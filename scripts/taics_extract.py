"""TAICS TS-0014 各部擷取腳本共用的函式。

各部的腳本（extract-part1.py、extract-part2.py）負責提供該文件的頁碼、
總表等級配置與內文標題；這裡處理共通的部分：雜湊值比對、取出 PDF 文字、
接合排版斷行、切出條文、偵測引用，以及輸出 JSON。

需要系統已安裝 poppler 的 pdftotext。
"""

import argparse
import hashlib
import json
import logging
import re
import subprocess
import sys
from pathlib import Path
from typing import Callable

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("taics-extract")

REQ_LINE = re.compile(r"^(5\.\d\.\d\.\d+)\s+(.*)$")
LIST_ITEM = re.compile(r"^\([a-z]\)\s")
ASCII_WORD_CHAR = re.compile(r"[A-Za-z0-9]")
NO_SPACE_AROUND = set("，。、；：「」（）()！？")


def sort_key(req_id: str) -> list[int]:
    """讓 5.2.10 排在 5.2.9 之後（依數字而非字串排序）。"""
    return [int(part) for part in req_id.split(".")]


def sha256_of(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1 << 20), b""):
            digest.update(chunk)
    return digest.hexdigest()


def pdf_lines(pdf: Path, first: int, last: int, page_header: str) -> list[str]:
    """取出指定頁範圍的文字行，去掉頁首、頁碼與空行。"""
    try:
        result = subprocess.run(
            ["pdftotext", "-f", str(first), "-l", str(last), str(pdf), "-"],
            check=True,
            capture_output=True,
            text=True,
        )
    except FileNotFoundError:
        log.error("找不到 pdftotext，請先安裝 poppler")
        sys.exit(2)
    except subprocess.CalledProcessError as error:
        log.error("pdftotext 執行失敗：%s", error.stderr.strip())
        sys.exit(2)

    lines = []
    for raw in result.stdout.replace("\f", "\n").split("\n"):
        line = raw.strip()
        if not line or line == page_header or re.fullmatch(r"\d{1,3}", line):
            continue
        lines.append(line)
    return lines


def join_wrapped(parts: list[str]) -> str:
    """接合因排版而斷開的行。

    原文在中文與英數字之間留有空白，因此斷行兩側只要有一側是英數字
    （且另一側不是全形標點）就補回一個空白，其餘直接相連。
    """
    text = ""
    for part in parts:
        if not text:
            text = part
            continue
        left, right = text[-1], part[0]
        needs_space = (
            (ASCII_WORD_CHAR.match(left) or ASCII_WORD_CHAR.match(right))
            and left not in NO_SPACE_AROUND
            and right not in NO_SPACE_AROUND
        )
        text += (" " if needs_space else "") + part
    return text


def join_paragraphs(lines: list[str], extra_starts: tuple[str, ...] = ()) -> str:
    """把多行文字整理成以 \\n 分隔的段落；(a)(b) 條列與指定行首另起一段。"""
    paragraphs: list[list[str]] = []
    for line in lines:
        starts_new = LIST_ITEM.match(line) or any(line.startswith(s) for s in extra_starts)
        if not paragraphs or starts_new:
            paragraphs.append([line])
        else:
            paragraphs[-1].append(line)
    return "\n".join(join_wrapped(p) for p in paragraphs)


def detect_refs(own_id: str, text: str) -> list[dict]:
    """找出條文引用的附錄、其他要求與整個分項。"""
    refs: list[dict] = []

    def add(ref_type: str, ref_id: str) -> None:
        ref = {"type": ref_type, "id": ref_id}
        if ref not in refs:
            refs.append(ref)

    for match in re.finditer(r"附錄\s*([A-Z])", text):
        add("appendix", match.group(1))
    for match in re.finditer(r"(?<![\d.])(5\.\d\.\d(?:\.\d+)?)(?![\d.])", text):
        ref_id = match.group(1)
        if ref_id == own_id:
            continue
        add("req" if ref_id.count(".") == 3 else "item", ref_id)
    return refs


def parse_body(
    lines: list[str],
    headings: dict[str, str | None],
    note_prefix: str,
) -> tuple[dict[str, str], dict[str, list[str]]]:
    """把內文切成條文與備考。

    headings：內文標題 -> 分項編號；構面層級的標題對應 None。
    note_prefix：備考行的開頭（第一部為「備考：」，第二部為「備註：」）。
    回傳 ({要求編號: 全文}, {分項編號: [備考]})。
    """
    # 過長的內文標題會被斷成兩行，先接回來才能辨識為標題
    merged: list[str] = []
    for line in lines:
        if merged and join_wrapped([merged[-1], line]) in headings:
            merged[-1] = join_wrapped([merged[-1], line])
        else:
            merged.append(line)

    requirements: dict[str, list[str]] = {}
    notes: dict[str, list[list[str]]] = {}
    current: list[str] | None = None
    current_item_id: str | None = None

    for line in merged:
        req_match = REQ_LINE.match(line)
        # 只有編號屬於目前分項才是新條文的開頭；
        # 否則是條文中引用其他條文編號時剛好落在行首（如第一部 5.2.6.1 引用 5.4.1.2）
        starts_requirement = (
            req_match is not None
            and current_item_id is not None
            and req_match.group(1).startswith(current_item_id + ".")
        )
        if starts_requirement:
            req_id = req_match.group(1)
            if req_id in requirements:
                log.error("條文編號重複出現：%s", req_id)
                sys.exit(3)
            current = [req_match.group(2)]
            requirements[req_id] = current
        elif line in headings:
            current = None
            current_item_id = headings[line]
        elif line.startswith("5. 一般要求"):
            current = None
        elif line.startswith(note_prefix) and current_item_id is not None:
            current = [line]
            notes.setdefault(current_item_id, []).append(current)
        elif current is not None:
            current.append(line)
        # 其餘為章節引言（如「本節詳盡載明…」），不屬於任何條文

    return (
        {req_id: join_paragraphs(parts) for req_id, parts in requirements.items()},
        {item_id: [join_paragraphs(n) for n in group] for item_id, group in notes.items()},
    )


# ---- 疊加文件（第二至四部）共用的擷取 --------------------------------------

# 「產品須依循「TAICS TS-0014-1 …第一部：一般要求」第 5.1.1 節之要求。」
FOLLOWS_BASE = re.compile(r"^產品須依循「TAICS TS-0014-1 .+」第 (5\.\d\.\d) 節之要求。$")

# 參考資料 [1]：原文所依據的第一部版本
CITED_BASE = re.compile(r"^\[1\]\s*(TAICS TS-0014-1 v[\d.]+[:：]\d{4})")

DIMENSION_DESCRIPTION = re.compile(r"^\([a-z]\)\s*([^：]+)：(.*)$")


def extract_cited_base(pdf: Path, page: int, page_header: str) -> str:
    """取出參考資料 [1] 所列的第一部版本（例：TAICS TS-0014-1 v1.0：2018）。"""
    for line in pdf_lines(pdf, page, page, page_header):
        match = CITED_BASE.match(line)
        if match:
            return match.group(1)
    log.error("第 %d 頁找不到參考資料 [1]", page)
    sys.exit(3)


def extract_overlay_dimension_descriptions(pdf: Path, page: int, page_header: str) -> dict[str, str]:
    """取出 4.1.1 的構面說明，回傳 {構面名稱: 說明}。原文的 (a)(b) 標號有誤植，不採用。"""
    lines = pdf_lines(pdf, page, page, page_header)
    try:
        start = next(i for i, line in enumerate(lines) if LIST_ITEM.match(line))
    except StopIteration:
        log.error("第 %d 頁找不到構面說明", page)
        sys.exit(3)
    end = next(
        (i for i, line in enumerate(lines) if i > start and line.startswith("安全要求分項")),
        len(lines),
    )
    descriptions = {}
    for paragraph in join_paragraphs(lines[start:end]).split("\n"):
        match = DIMENSION_DESCRIPTION.match(paragraph)
        if match:
            descriptions[match.group(1).strip()] = match.group(2).strip()
    return descriptions


def build_overlay(pdf: Path, cfg: dict) -> dict:
    """依設定擷取一份疊加文件（第二至四部）。

    這些文件的條文多數是「產品須依循第一部第 5.x.x 節之要求」，其餘為新增要求：
      - 「依循第一部」的條文標上 baseRef，不列入等級欄位（原文總表該格為「-」）。
      - 新增要求依 cfg["table"] 的配置列入等級欄位。
      - cfg["missing_in_body"] 列出「總表有、內文沒有」的編號，以空白條文加上
        missingInBody 標記收錄，照實反映原文的出入。

    cfg 的欄位見各部腳本（extract-part2.py 等）。
    """
    page_header = cfg["page_header"]
    missing_in_body = set(cfg.get("missing_in_body", ()))

    headings: dict[str, str | None] = {name: None for name in cfg["dimension_headings"]}
    for _, _, items in cfg["table"]:
        for item_id, _, body_name, _ in items:
            headings[body_name] = item_id

    lines = pdf_lines(pdf, cfg["page_body_first"], cfg["page_body_last"], page_header)
    requirement_text, notes = parse_body(lines, headings, note_prefix=cfg["note_prefix"])

    descriptions = {}
    if cfg.get("page_dimensions"):
        descriptions = extract_overlay_dimension_descriptions(
            pdf, cfg["page_dimensions"], page_header
        )

    known_items = {item_id for _, _, items in cfg["table"] for item_id, _, _, _ in items}
    orphans = sorted(r for r in requirement_text if r.rsplit(".", 1)[0] not in known_items)
    if orphans:
        log.error("內文條文不屬於任何已設定的分項：%s", ", ".join(orphans))
        sys.exit(3)

    dimensions = []
    for dim_id, dim_name, items in cfg["table"]:
        out_items = []
        for item_id, table_name, body_name, level_map in items:
            levels = {str(level): level_map.get(level, []) for level in (1, 2, 3)}
            listed = {req_id for ids in levels.values() for req_id in ids}
            in_body = {r for r in requirement_text if r.rsplit(".", 1)[0] == item_id}

            absent = listed - in_body
            unexpected = sorted(absent - missing_in_body)
            if unexpected:
                log.error("總表列出但內文找不到：%s", ", ".join(unexpected))
                sys.exit(3)

            requirements = []
            for req_id in sorted(in_body | absent, key=sort_key):
                if req_id in absent:
                    requirements.append(
                        {"id": req_id, "text": "", "refs": [], "missingInBody": True}
                    )
                    continue

                text = requirement_text[req_id]
                follows = FOLLOWS_BASE.match(text)
                if follows:
                    # 依循第一部：不屬於新增要求，也不應出現在等級欄位
                    if req_id in listed:
                        log.error("%s 是「依循第一部」的條文，卻列在等級欄位", req_id)
                        sys.exit(3)
                    requirements.append(
                        {
                            "id": req_id,
                            "text": text,
                            "refs": [],
                            "baseRef": {"part": 1, "item": follows.group(1)},
                        }
                    )
                else:
                    requirements.append(
                        {"id": req_id, "text": text, "refs": detect_refs(req_id, text)}
                    )

            out_items.append(
                {
                    "id": item_id,
                    "tableName": table_name,
                    "bodyName": body_name,
                    "levels": levels,
                    "requirements": requirements,
                    "notes": notes.get(item_id, []),
                }
            )

        dimension = {"id": dim_id, "name": dim_name, "items": out_items}
        if dim_name in descriptions:
            dimension["description"] = descriptions[dim_name]
        dimensions.append(dimension)

    unused = sorted(missing_in_body - {r["id"] for d in dimensions for i in d["items"] for r in i["requirements"] if r.get("missingInBody")})
    if unused:
        log.error("設定為內文缺漏的編號其實存在於內文或未列於總表：%s", ", ".join(unused))
        sys.exit(3)

    return {
        "part": cfg["part"],
        "docId": cfg["doc_id"],
        "version": cfg["version"],
        "title": cfg["title"],
        "device": cfg["device"],
        "basePart": 1,
        "citedBase": extract_cited_base(pdf, cfg["page_references"], page_header),
        "publisher": "台灣資通產業標準協會 (TAICS)",
        "copyright": "此文件之著作權歸經濟部工業局所有。",
        "source": {
            "url": cfg["source_url"],
            "sha256": cfg["sha256"],
            "retrievedAt": cfg["retrieved_at"],
        },
        "dimensions": dimensions,
        "appendices": [],
        "sourceNotes": cfg["source_notes"],
    }


def run_overlay_cli(cfg: dict, script_path: str) -> int:
    """疊加文件腳本的進入點。"""
    part = cfg["part"]
    return run_cli(
        description=f"由官方 PDF 產生 part{part}.json",
        pdf_help=f"{cfg['doc_id']} {cfg['version']} 官方 PDF 的路徑",
        expected_sha256=cfg["sha256"],
        default_output=Path(script_path).resolve().parent.parent
        / "src"
        / "data"
        / f"part{part}.json",
        build=lambda pdf: build_overlay(pdf, cfg),
    )


def run_cli(
    description: str,
    pdf_help: str,
    expected_sha256: str,
    default_output: Path,
    build: Callable[[Path], dict],
) -> int:
    """共用的命令列流程：檢查檔案 -> 比對 SHA-256 -> 擷取 -> 寫出 JSON。"""
    parser = argparse.ArgumentParser(description=description)
    parser.add_argument("pdf", type=Path, help=pdf_help)
    parser.add_argument("-o", "--output", type=Path, default=default_output)
    args = parser.parse_args()

    if not args.pdf.is_file():
        log.error("找不到 PDF：%s", args.pdf)
        return 1

    actual = sha256_of(args.pdf)
    if actual != expected_sha256:
        log.error("SHA-256 不符，這不是已核對過的官方文件。")
        log.error("  預期：%s", expected_sha256)
        log.error("  實際：%s", actual)
        return 1
    log.info("SHA-256 相符：%s", actual)

    data = build(args.pdf)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    count = sum(len(i["requirements"]) for d in data["dimensions"] for i in d["items"])
    log.info(
        "已輸出 %s（%d 條條文、%d 個附錄）",
        args.output.name,
        count,
        len(data.get("appendices", [])),
    )
    return 0
