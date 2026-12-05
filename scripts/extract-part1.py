#!/usr/bin/env python3
"""由 TAICS TS-0014-1 v2.0:2021 官方 PDF 產生 src/data/part1.json。

用法：
    python3 scripts/extract-part1.py work/taics-ts-0014-1_20210401.pdf

流程：
  1. 比對 PDF 的 SHA-256，不符即中止（確保 JSON 的來源是已核對過的那一份官方文件）。
  2. 以 pdftotext 取出構面說明、條文與附錄 A–C 的文字。
  3. 套用腳本內的總表等級配置（已對照 PDF 頁面影像逐格核對）。
  4. 輸出 JSON。條文逐字照原文，只接合排版造成的斷行。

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

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("extract-part1")

# ---- 來源資訊 ---------------------------------------------------------------

SOURCE_URL = (
    "https://www.taics.org.tw/files/FileDownload/"
    "20210401_TAICS%20TS%200014-1%20v2.0-"
    "%E5%BD%B1%E5%83%8F%E7%9B%A3%E6%8E%A7%E7%B3%BB%E7%B5%B1%E8%B3%87%E5%AE%89%E6%A8%99%E6%BA%96-"
    "%E7%AC%AC%E4%B8%80%E9%83%A8_%E4%B8%80%E8%88%AC%E8%A6%81%E6%B1%82_4.pdf"
)
EXPECTED_SHA256 = "5d989067702fbeda15ec66a18d3f1e4e72d77c23b8a99eb4cac2534dadd9720e"
RETRIEVED_AT = "2026-12-05"

# PDF 頁碼（非印刷頁碼）
PAGE_DIMENSIONS = 16  # 4.1.1 安全構面說明
PAGE_BODY_FIRST = 18  # 5. 一般要求
PAGE_BODY_LAST = 24  # 5.5 結束
PAGE_APPENDIX = {"A": 25, "B": 26, "C": 27}

PAGE_HEADER = "TAICS TS-0014-1 v2.0:2021"

# ---- 表 1 安全要求等級總表（對照 PDF 第 15–16 頁影像核對）--------------------
# 每個分項：(編號, 總表名稱, 內文標題, {等級: [要求編號]})
# 內文標題與總表名稱不同時照實分別記錄，不自行統一。

TABLE = [
    (
        "5.1",
        "實體安全",
        [
            ("5.1.1", "實體埠之安全管控", "實體埠之安全管控", {1: ["5.1.1.1"]}),
            ("5.1.2", "實體異常行為警示", "實體異常行為警示", {2: ["5.1.2.1", "5.1.2.2"]}),
            ("5.1.3", "實體防護", "實體防護", {1: ["5.1.3.1"]}),
            ("5.1.4", "安全啟動", "安全啟動", {3: ["5.1.4.1"]}),
        ],
    ),
    (
        "5.2",
        "系統安全",
        [
            (
                "5.2.1",
                "作業系統與網路服務安全",
                "作業系統與網路服務安全",
                {1: ["5.2.1.1"], 2: ["5.2.1.1"], 3: ["5.2.1.2"]},
            ),
            (
                "5.2.2",
                "最小化網路與服務安全",
                "最小化網路與服務安全",
                {1: ["5.2.2.1", "5.2.2.2"]},
            ),
            (
                "5.2.3",
                "更新安全",
                "更新安全",
                {1: ["5.2.3.1", "5.2.3.2", "5.2.3.3", "5.2.3.4", "5.2.3.5"]},
            ),
            (
                "5.2.4",
                "敏感性資料儲存安全",
                "敏感性資料儲存安全",
                {1: ["5.2.4.1", "5.2.4.2"], 2: ["5.2.4.3"], 3: ["5.2.4.4"]},
            ),
            ("5.2.5", "網頁管理介面安全", "網頁管理介面安全", {1: ["5.2.5.1"]}),
            (
                "5.2.6",
                "操控程式之應用程式安全",
                "ONVIF (Open Network Video Interface Forum)應用程式介面(API)安全",
                {1: ["5.2.6.1", "5.2.6.2", "5.2.6.3"]},
            ),
            (
                "5.2.7",
                "安全事件日誌檔與警示",
                "安全事件日誌檔與警示",
                {1: ["5.2.7.1", "5.2.7.2", "5.2.7.3"]},
            ),
        ],
    ),
    (
        "5.3",
        "通訊安全",
        [
            (
                "5.3.1",
                "敏感性資料傳輸安全",
                "敏感性資料傳輸安全",
                {1: ["5.3.1.1"], 2: ["5.3.1.2"], 3: ["5.3.1.3"]},
            ),
            (
                "5.3.2",
                "通訊協定與設置安全",
                "通訊協定與設置安全",
                {1: ["5.3.2.1", "5.3.2.2"], 2: ["5.3.2.3"]},
            ),
            (
                "5.3.3",
                "Wi-Fi 通訊安全",
                "Wi-Fi 通訊安全",
                {1: ["5.3.3.1", "5.3.3.2"], 2: ["5.3.3.3"], 3: ["5.3.3.4"]},
            ),
        ],
    ),
    (
        "5.4",
        "身分鑑別與授權機制安全",
        [
            (
                "5.4.1",
                "鑑別機制安全",
                "鑑別機制安全",
                {1: ["5.4.1.1", "5.4.1.2"], 2: ["5.4.1.3", "5.4.1.4"], 3: ["5.4.1.5", "5.4.1.6"]},
            ),
            (
                "5.4.2",
                "通行碼鑑別機制",
                "通行碼鑑別安全",
                {1: ["5.4.2.1", "5.4.2.2", "5.4.2.3", "5.4.2.4"], 3: ["5.4.2.5", "5.4.2.6"]},
            ),
            ("5.4.3", "權限控管", "權限管控", {1: ["5.4.3.1", "5.4.3.2"]}),
        ],
    ),
    (
        "5.5",
        "隱私保護",
        [
            (
                "5.5.1",
                "隱私資料的存取保護",
                "隱私資料的存取保護",
                {1: ["5.5.1.1", "5.5.1.2"]},
            ),
            (
                "5.5.2",
                "隱私資料的傳輸保護",
                "隱私資料的傳輸保護",
                {1: ["5.5.2.1"], 2: ["5.5.2.2"], 3: ["5.5.2.3"]},
            ),
        ],
    ),
]

# 內文中各構面的章節標題（用來辨識「不是條文內容」的標題行）
DIMENSION_BODY_HEADINGS = [
    "實體安全要求",
    "系統安全要求",
    "通訊安全要求",
    "身分鑑別與授權機制安全要求",
    "隱私保護要求",
]

# 附錄中需要另起一段的行首（除了 (a)(b)(c) 條列之外）
APPENDIX_PARAGRAPH_STARTS = ["定義在 RFC", "傳輸層安全性協定 v1.2", "Wi-Fi 保護設置 v2"]

# 原文不一致或值得提醒之處：照原文呈現，另加註記，不自行修正
SOURCE_NOTES = [
    {
        "target": {"type": "req", "id": "5.2.1.1"},
        "note": "總表中此條同時列於 1 級與 2 級。",
    },
    {
        "target": {"type": "item", "id": "5.2.6"},
        "note": "分項名稱在總表為「操控程式之應用程式安全」，內文標題為"
        "「ONVIF (Open Network Video Interface Forum)應用程式介面(API)安全」。",
    },
    {
        "target": {"type": "item", "id": "5.4.2"},
        "note": "分項名稱在總表為「通行碼鑑別機制」，內文標題為「通行碼鑑別安全」。",
    },
    {
        "target": {"type": "item", "id": "5.4.3"},
        "note": "分項名稱在總表為「權限控管」，內文標題為「權限管控」。",
    },
    {
        "target": {"type": "req", "id": "5.3.3.2"},
        "note": "條文要求「Wi-Fi 保護存取 (WPA)」之版本符合附錄 C，"
        "而附錄 C 的標題與內文用語為「Wi-Fi 保護設置」。",
    },
]

# ---- 文字處理 ---------------------------------------------------------------

REQ_LINE = re.compile(r"^(5\.\d\.\d\.\d+)\s+(.*)$")
LIST_ITEM = re.compile(r"^\([a-z]\)\s")
ASCII_WORD_CHAR = re.compile(r"[A-Za-z0-9]")
NO_SPACE_AROUND = set("，。、；：「」（）()！？")


def sha256_of(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1 << 20), b""):
            digest.update(chunk)
    return digest.hexdigest()


def pdf_lines(pdf: Path, first: int, last: int) -> list[str]:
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
        if not line or line == PAGE_HEADER or re.fullmatch(r"\d{1,3}", line):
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


# ---- 擷取 -------------------------------------------------------------------


def extract_dimension_descriptions(pdf: Path) -> dict[str, str]:
    """取出 4.1.1 的 (a)–(e) 構面說明，回傳 {構面名稱: 說明}。"""
    lines = pdf_lines(pdf, PAGE_DIMENSIONS, PAGE_DIMENSIONS)
    start = next(i for i, line in enumerate(lines) if LIST_ITEM.match(line))
    descriptions = {}
    for paragraph in join_paragraphs(lines[start:]).split("\n"):
        match = re.match(r"^\([a-z]\)\s*([^：]+)：(.*)$", paragraph)
        if match:
            descriptions[match.group(1).strip()] = match.group(2).strip()
    return descriptions


def extract_body(pdf: Path) -> tuple[dict[str, str], dict[str, list[str]]]:
    """取出條文與備考。回傳 ({要求編號: 全文}, {分項編號: [備考]})。"""
    # 內文標題 -> 分項編號；構面層級的標題對應 None
    headings: dict[str, str | None] = {name: None for name in DIMENSION_BODY_HEADINGS}
    for _, _, items in TABLE:
        for item_id, _, body_name, _ in items:
            headings[body_name] = item_id

    lines = pdf_lines(pdf, PAGE_BODY_FIRST, PAGE_BODY_LAST)

    # 5.2.6 的內文標題過長被斷成兩行，先接回來才能辨識為標題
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
        # 否則是條文中引用其他條文編號時剛好落在行首（如 5.2.6.1 引用 5.4.1.2）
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
        elif line.startswith("備考：") and current_item_id is not None:
            current = [line]
            notes.setdefault(current_item_id, []).append(current)
        elif current is not None:
            current.append(line)
        # 其餘為章節引言（如「本節詳盡載明…」），不屬於任何條文

    return (
        {req_id: join_paragraphs(parts) for req_id, parts in requirements.items()},
        {item_id: [join_paragraphs(n) for n in group] for item_id, group in notes.items()},
    )


def extract_appendix(pdf: Path, letter: str) -> dict:
    lines = pdf_lines(pdf, PAGE_APPENDIX[letter], PAGE_APPENDIX[letter])
    if lines[0] != f"附錄 {letter}":
        log.error("第 %d 頁不是附錄 %s：%r", PAGE_APPENDIX[letter], letter, lines[0])
        sys.exit(3)
    return {
        "id": letter,
        "kind": lines[1].strip("()"),
        "title": lines[2],
        "text": join_paragraphs(lines[3:], tuple(APPENDIX_PARAGRAPH_STARTS)),
    }


def build(pdf: Path) -> dict:
    descriptions = extract_dimension_descriptions(pdf)
    requirement_text, notes = extract_body(pdf)

    dimensions = []
    for dim_id, dim_name, items in TABLE:
        out_items = []
        for item_id, table_name, body_name, level_map in items:
            levels = {str(level): level_map.get(level, []) for level in (1, 2, 3)}
            req_ids = sorted(
                {req_id for ids in levels.values() for req_id in ids},
                key=lambda value: [int(part) for part in value.split(".")],
            )
            out_items.append(
                {
                    "id": item_id,
                    "tableName": table_name,
                    "bodyName": body_name,
                    "levels": levels,
                    "requirements": [
                        {
                            "id": req_id,
                            "text": requirement_text.get(req_id, ""),
                            "refs": detect_refs(req_id, requirement_text.get(req_id, "")),
                        }
                        for req_id in req_ids
                    ],
                    "notes": notes.get(item_id, []),
                }
            )
        dimensions.append(
            {
                "id": dim_id,
                "name": dim_name,
                "description": descriptions.get(dim_name, ""),
                "items": out_items,
            }
        )

    listed = {r["id"] for d in dimensions for i in d["items"] for r in i["requirements"]}
    unlisted = sorted(set(requirement_text) - listed)
    if unlisted:
        log.error("內文有條文未列於總表配置：%s", ", ".join(unlisted))
        sys.exit(3)

    return {
        "part": 1,
        "docId": "TAICS TS-0014-1",
        "version": "v2.0:2021",
        "title": "影像監控系統資安標準-第一部：一般要求 v2",
        "publisher": "台灣資通產業標準協會 (TAICS)",
        "copyright": "此文件之著作權歸經濟部工業局所有。",
        "source": {
            "url": SOURCE_URL,
            "sha256": EXPECTED_SHA256,
            "retrievedAt": RETRIEVED_AT,
        },
        "dimensions": dimensions,
        "appendices": [extract_appendix(pdf, letter) for letter in ("A", "B", "C")],
        "sourceNotes": SOURCE_NOTES,
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="由官方 PDF 產生 part1.json")
    parser.add_argument("pdf", type=Path, help="TAICS TS-0014-1 v2.0:2021 官方 PDF 的路徑")
    parser.add_argument(
        "-o",
        "--output",
        type=Path,
        default=Path(__file__).resolve().parent.parent / "src" / "data" / "part1.json",
    )
    args = parser.parse_args()

    if not args.pdf.is_file():
        log.error("找不到 PDF：%s", args.pdf)
        return 1

    actual = sha256_of(args.pdf)
    if actual != EXPECTED_SHA256:
        log.error("SHA-256 不符，這不是已核對過的官方文件。")
        log.error("  預期：%s", EXPECTED_SHA256)
        log.error("  實際：%s", actual)
        return 1
    log.info("SHA-256 相符：%s", actual)

    data = build(args.pdf)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    count = sum(len(i["requirements"]) for d in data["dimensions"] for i in d["items"])
    log.info("已輸出 %s（%d 條要求、%d 個附錄）", args.output.name, count, len(data["appendices"]))
    return 0


if __name__ == "__main__":
    sys.exit(main())
