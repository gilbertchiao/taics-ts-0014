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
