#!/usr/bin/env python3
"""由 TAICS TS-0014-2 v2.0:2018 官方 PDF 產生 src/data/part2.json。

用法：
    python3 scripts/extract-part2.py work/taics-ts-0014-2_20210401.pdf

第二部（網路攝影機）的條文多數是「產品須依循第一部第 5.x.x 節之要求」，
只有少數是新增要求。這裡把全部條文照原文收錄：
  - 「依循第一部」的條文標上 baseRef（指向第一部的分項），不列入等級欄位，
    因為原文總表該格為「-」。
  - 新增要求依總表配置列入等級欄位（已對照 PDF 頁面影像逐格核對）。

附錄 A（各標準規範對照表）不收錄。
"""

import re
import sys
from pathlib import Path

from taics_extract import detect_refs, log, parse_body, pdf_lines, run_cli, sort_key

# ---- 來源資訊 ---------------------------------------------------------------

SOURCE_URL = (
    "https://www.taics.org.tw/files/FileDownload/"
    "20210401_TAICS%20TS%200014-2%20v2.0-"
    "%E5%BD%B1%E5%83%8F%E7%9B%A3%E6%8E%A7%E7%B3%BB%E7%B5%B1%E8%B3%87%E5%AE%89%E6%A8%99%E6%BA%96-"
    "%E7%AC%AC%E4%BA%8C%E9%83%A8_%E7%B6%B2%E8%B7%AF%E6%94%9D%E5%BD%B1%E6%A9%9F_3.pdf"
)
EXPECTED_SHA256 = "bfe3f9104fb137b2170ba392b4391d6d2a12ff7b9deff91e5dac6fbc057eaf2b"
RETRIEVED_AT = "2026-12-05"

# PDF 頁碼（非印刷頁碼）
PAGE_BODY_FIRST = 12  # 5. 一般要求
PAGE_BODY_LAST = 16  # 5.5 結束
PAGE_REFERENCES = 18  # 參考資料

PAGE_HEADER = "TAICS TS-0014-2 v2.0:2018"

# ---- 表 1 安全要求等級總表（對照 PDF 第 10 頁影像核對）----------------------
# 每個分項：(編號, 總表名稱, 內文標題, {等級: [要求編號]})
# 第二部的總表名稱與內文標題有幾處不一致（5.2.6、5.3.2、5.3.3 等），照實分別記錄。

TABLE = [
    (
        "5.1",
        "實體安全",
        [
            ("5.1.1", "實體埠之安全管控", "實體埠之安全管控", {2: ["5.1.1.2"]}),
            ("5.1.2", "實體異常行為警示", "實體異常行為警示", {}),
            ("5.1.3", "實體防護", "實體防護", {2: ["5.1.3.2"]}),
            ("5.1.4", "安全啟動", "安全啟動", {}),
        ],
    ),
    (
        "5.2",
        "系統安全",
        [
            ("5.2.1", "作業系統與網路服務安全", "作業系統與網路服務安全", {}),
            ("5.2.2", "網路服務連接埠安全", "網路服務連接埠安全", {}),
            ("5.2.3", "更新安全", "更新安全", {}),
            ("5.2.4", "敏感性資料儲存安全", "敏感性資料儲存安全", {}),
            ("5.2.5", "網頁管理介面安全", "網頁管理介面安全", {}),
            ("5.2.6", "操控程式之應用程式安全", "操控程式之應用程式介面(API)安全", {}),
            ("5.2.7", "日誌檔與警示", "日誌檔與警示", {}),
        ],
    ),
    (
        "5.3",
        "通訊安全",
        [
            ("5.3.1", "敏感性資料傳輸安全", "敏感性資料傳輸安全", {}),
            ("5.3.2", "通訊介面的安全設置", "通訊協定與設置安全", {3: ["5.3.2.2"]}),
            ("5.3.3", "通訊協定安全", "Wi-Fi 通訊安全", {}),
        ],
    ),
    (
        "5.4",
        "身分鑑別與授權機制安全",
        [
            ("5.4.1", "鑑別機制安全", "鑑別機制安全", {}),
            ("5.4.2", "通行碼鑑別機制", "通行碼鑑別安全", {}),
            ("5.4.3", "權限控管", "權限管控", {}),
        ],
    ),
    (
        "5.5",
        "隱私保護",
        [
            ("5.5.1", "隱私資料的存取保護", "隱私資料的存取保護", {2: ["5.5.1.2"]}),
            ("5.5.2", "隱私資料的傳輸保護", "隱私資料的傳輸保護", {}),
        ],
    ),
]

DIMENSION_BODY_HEADINGS = [
    "實體安全要求",
    "系統安全要求",
    "通訊安全要求",
    "身分鑑別與授權機制安全要求",
    "隱私保護要求",
]

# 「產品須依循「TAICS TS-0014-1 …第一部：一般要求」第 5.1.1 節之要求。」
FOLLOWS_BASE = re.compile(r"^產品須依循「TAICS TS-0014-1 .+」第 (5\.\d\.\d) 節之要求。$")

# 參考資料 [1]：第二部原文所依據的第一部版本
CITED_BASE = re.compile(r"^\[1\]\s*(TAICS TS-0014-1 v[\d.]+[:：]\d{4})")

SOURCE_NOTES = [
    {
        "target": {"type": "item", "id": "5.3.2"},
        "note": "第二部的分項名稱在總表為「通訊介面的安全設置」，內文標題為「通訊協定與設置安全」。",
    },
    {
        "target": {"type": "item", "id": "5.3.3"},
        "note": "第二部的分項名稱在總表為「通訊協定安全」，內文標題為「Wi-Fi 通訊安全」。",
    },
]


def extract_cited_base(pdf: Path) -> str:
    """取出參考資料 [1] 所列的第一部版本（例：TAICS TS-0014-1 v1.0：2018）。"""
    for line in pdf_lines(pdf, PAGE_REFERENCES, PAGE_REFERENCES, PAGE_HEADER):
        match = CITED_BASE.match(line)
        if match:
            return match.group(1)
    log.error("第 %d 頁找不到參考資料 [1]", PAGE_REFERENCES)
    sys.exit(3)


def build(pdf: Path) -> dict:
    headings: dict[str, str | None] = {name: None for name in DIMENSION_BODY_HEADINGS}
    for _, _, items in TABLE:
        for item_id, _, body_name, _ in items:
            headings[body_name] = item_id

    lines = pdf_lines(pdf, PAGE_BODY_FIRST, PAGE_BODY_LAST, PAGE_HEADER)
    requirement_text, notes = parse_body(lines, headings, note_prefix="備註：")

    dimensions = []
    for dim_id, dim_name, items in TABLE:
        out_items = []
        for item_id, table_name, body_name, level_map in items:
            levels = {str(level): level_map.get(level, []) for level in (1, 2, 3)}
            listed = {req_id for ids in levels.values() for req_id in ids}

            requirements = []
            for req_id in sorted(
                (r for r in requirement_text if r.startswith(item_id + ".")), key=sort_key
            ):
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

            missing = sorted(listed - {r["id"] for r in requirements})
            if missing:
                log.error("總表列出但內文找不到：%s", ", ".join(missing))
                sys.exit(3)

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
        dimensions.append({"id": dim_id, "name": dim_name, "items": out_items})

    return {
        "part": 2,
        "docId": "TAICS TS-0014-2",
        "version": "v2.0:2018",
        "title": "影像監控系統資安標準-第二部：網路攝影機",
        "device": "網路攝影機",
        "basePart": 1,
        "citedBase": extract_cited_base(pdf),
        "publisher": "台灣資通產業標準協會 (TAICS)",
        "copyright": "此文件之著作權歸經濟部工業局所有。",
        "source": {
            "url": SOURCE_URL,
            "sha256": EXPECTED_SHA256,
            "retrievedAt": RETRIEVED_AT,
        },
        "dimensions": dimensions,
        "appendices": [],
        "sourceNotes": SOURCE_NOTES,
    }


def main() -> int:
    return run_cli(
        description="由官方 PDF 產生 part2.json",
        pdf_help="TAICS TS-0014-2 v2.0:2018 官方 PDF 的路徑",
        expected_sha256=EXPECTED_SHA256,
        default_output=Path(__file__).resolve().parent.parent / "src" / "data" / "part2.json",
        build=build,
    )


if __name__ == "__main__":
    sys.exit(main())
