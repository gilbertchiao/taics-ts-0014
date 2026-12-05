# TAICS TS-0014 互動式檢視工具（非官方）

以「表 1 安全要求等級總表」為主畫面，查閱 TAICS TS-0014《影像監控系統資安標準》各安全等級、各安全要求分項的完整內容。

- 點選總表中的要求編號（如 `5.2.3.3`）或分項名稱，查看條文全文、同分項的其他要求、備考與引用的附錄。
- 選擇安全等級後，以累進方式標示該等級需符合的全部要求（選 2 級即包含 1 級與 2 級）。
- 選擇裝置類型：「一般要求」只看第一部；「網路攝影機」為第一部的全部要求加上第二部新增的要求（標示「第二部」）。
- 目前的裝置、等級與開啟的條文會寫入網址，可直接分享連結，例如 `#/p1/level/2/req/5.2.3.3`。

目前涵蓋第一部（TS-0014-1 v2.0:2021 一般要求）與第二部（TS-0014-2 v2.0:2018 網路攝影機）。第三、四部（影像錄影機、網路儲存裝置）尚未納入。

### 關於「網路攝影機」檢視

第二部的條文多數是「依循第一部第 5.x.x 節之要求」，只新增 4 條要求。本站把這 4 條併入第一部的總表一起呈現，方便查閱網路攝影機在各等級需符合的全部要求。這是本站的整理，不是原文的樣貌：第二部（2018）原文所列的參考版本為第一部 v1.0:2018，而本站採用的第一部為 v2.0:2021。

## 聲明

- 本專案為**非官方**的閱讀輔助工具，與台灣資通產業標準協會 (TAICS) 及主管機關無隸屬關係。內容以官方發布之文件為準。
- 標準原文之著作權歸經濟部工業局所有。本專案僅為方便查閱而節錄條文，未修改原文內容；原文中前後不一致之處照原文呈現，另以「原文註記」標示。
- **若本專案內容有侵權疑慮，請透過本 repo 的 [GitHub Issues](../../issues) 告知，將儘速下架。**

## 資料來源

條文由官方 PDF 擷取後存為 `src/data/part1.json`、`src/data/part2.json`。原始 PDF 不納入本 repo。

| 文件 | 官方下載 | SHA-256 |
| --- | --- | --- |
| TAICS TS-0014-1 v2.0:2021 第一部：一般要求 v2 | [taics.org.tw](https://www.taics.org.tw/files/FileDownload/20210401_TAICS%20TS%200014-1%20v2.0-%E5%BD%B1%E5%83%8F%E7%9B%A3%E6%8E%A7%E7%B3%BB%E7%B5%B1%E8%B3%87%E5%AE%89%E6%A8%99%E6%BA%96-%E7%AC%AC%E4%B8%80%E9%83%A8_%E4%B8%80%E8%88%AC%E8%A6%81%E6%B1%82_4.pdf) | `5d989067702fbeda15ec66a18d3f1e4e72d77c23b8a99eb4cac2534dadd9720e` |
| TAICS TS-0014-2 v2.0:2018 第二部：網路攝影機 | [taics.org.tw](https://www.taics.org.tw/files/FileDownload/20210401_TAICS%20TS%200014-2%20v2.0-%E5%BD%B1%E5%83%8F%E7%9B%A3%E6%8E%A7%E7%B3%BB%E7%B5%B1%E8%B3%87%E5%AE%89%E6%A8%99%E6%BA%96-%E7%AC%AC%E4%BA%8C%E9%83%A8_%E7%B6%B2%E8%B7%AF%E6%94%9D%E5%BD%B1%E6%A9%9F_3.pdf) | `bfe3f9104fb137b2170ba392b4391d6d2a12ff7b9deff91e5dac6fbc057eaf2b` |

其他版本與相關文件請見 [TAICS 出版資訊](https://www.taics.org.tw/Publishing.aspx)。

### 重新產生資料

需要 Python 3 與 poppler（提供 `pdftotext`）。將官方 PDF 下載到 `work/`（此目錄不進版控）後執行：

```bash
shasum -a 256 work/*.pdf   # 應與上表相同
python3 scripts/extract-part1.py work/taics-ts-0014-1_20210401.pdf
python3 scripts/extract-part2.py work/taics-ts-0014-2_20210401.pdf
npm run validate
```

擷取腳本會先比對 SHA-256，不符即中止。總表的等級配置寫在腳本內，已對照 PDF 頁面逐格核對。

## 開發

需要 Node.js 20 以上。

```bash
npm install
npm run dev        # 本機開發
npm test           # Jest 測試
npm run validate   # 檢查總表與條文是否一致
npm run build      # 建置到 dist/
npm run format     # Prettier 格式化
```

### 專案結構

```
scripts/extract-part*.py   由官方 PDF 產生 JSON（共用函式在 taics_extract.py）
scripts/validate-data.js   資料一致性檢查（單檔與跨檔）
src/data/part1.json        第一部的總表、條文與附錄
src/data/part2.json        第二部的總表與條文
src/lib/                   檢視合併、等級累進、引用、網址狀態、資料檢查（純函式）
src/components/            裝置選擇、等級切換、總表、詳情面板、頁尾
tests/                     Jest 測試
docs/                      設計文件與實作計畫
```

## 授權

程式碼採 [MIT License](LICENSE)。授權範圍**不包含**標準條文內容（`src/data/` 內的條文文字），其著作權歸原權利人所有。
