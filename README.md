# TAICS TS-0014 互動式檢視工具（非官方）

以「表 1 安全要求等級總表」為主畫面，查閱 TAICS TS-0014《影像監控系統資安標準》各安全等級、各安全要求分項的完整內容。

網站：<https://gilbertchiao.github.io/taics-ts-0014/>

- 點選總表中的要求編號（如 `5.2.3.3`）或分項名稱，查看條文全文、同分項的其他要求、備考與引用的附錄。
- 選擇安全等級後，以累進方式標示該等級需符合的全部要求（選 2 級即包含 1 級與 2 級）。
- 選擇裝置類型：「一般要求」只看第一部；「網路攝影機」「影像錄影機」「網路儲存裝置」為第一部的全部要求，加上該裝置那一部新增的要求（標示出自第幾部）。
- 目前的裝置、等級與開啟的條文會寫入網址，可直接分享連結，例如 `#/p1/level/2/req/5.2.3.3`。

涵蓋 TS-0014 全部四部：

| 裝置類型 | 來源文件 | 1 級 | 2 級 | 3 級 |
| --- | --- | --- | --- | --- |
| 一般要求 | 第一部 v2.0:2021 | 35 | 44 | 54 |
| 網路攝影機 | 第一部＋第二部 v2.0:2018 | 35 | 47 | 58 |
| 影像錄影機 | 第一部＋第三部 v1.0:2018 | 38 | 53 | 66 |
| 網路儲存裝置 | 第一部＋第四部 v1.0:2018 | 38 | 53 | 66 |

數字為各等級累進後需符合的要求條數。

### 關於裝置檢視

第二至四部的條文多數是「依循第一部第 5.x.x 節之要求」，另外新增少數要求（第三、四部還新增了分項與「應用程式安全」構面）。本站把新增的部分併入第一部的總表一起呈現，方便查閱各裝置在各等級需符合的全部要求。

這是本站的整理，不是原文的樣貌：

- 第二至四部（2018）原文所列的參考版本為第一部 v1.0:2018，而本站採用的第一部為 v2.0:2021。
- 各部的要求編號可能與第一部重複（例如 `5.5.1.2`），畫面上以「第二部」等標示區分。
- 第四部的總表在 2 級列有 `5.5.1.2`，但內文沒有這一條。本站照總表列出並加註，不自行補上內容；因此網路儲存裝置的 2 級、3 級條數包含這一條沒有內容的要求。

## 聲明

- 本專案為**非官方**的閱讀輔助工具，與台灣資通產業標準協會 (TAICS) 及主管機關無隸屬關係。內容以官方發布之文件為準。
- 標準原文之著作權歸經濟部工業局所有。本專案僅為方便查閱而節錄條文，未修改原文內容；原文中前後不一致之處照原文呈現，另以「原文註記」標示。
- **若本專案內容有侵權疑慮，請透過本 repo 的 [GitHub Issues](../../issues) 告知，將儘速下架。**

## 資料來源

條文由官方 PDF 擷取後存為 `src/data/part1.json` 至 `part4.json`。原始 PDF 不納入本 repo。

| 文件 | 官方下載 | SHA-256 |
| --- | --- | --- |
| TAICS TS-0014-1 v2.0:2021 第一部：一般要求 v2 | [taics.org.tw](https://www.taics.org.tw/files/FileDownload/20210401_TAICS%20TS%200014-1%20v2.0-%E5%BD%B1%E5%83%8F%E7%9B%A3%E6%8E%A7%E7%B3%BB%E7%B5%B1%E8%B3%87%E5%AE%89%E6%A8%99%E6%BA%96-%E7%AC%AC%E4%B8%80%E9%83%A8_%E4%B8%80%E8%88%AC%E8%A6%81%E6%B1%82_4.pdf) | `5d989067702fbeda15ec66a18d3f1e4e72d77c23b8a99eb4cac2534dadd9720e` |
| TAICS TS-0014-2 v2.0:2018 第二部：網路攝影機 | [taics.org.tw](https://www.taics.org.tw/files/FileDownload/20210401_TAICS%20TS%200014-2%20v2.0-%E5%BD%B1%E5%83%8F%E7%9B%A3%E6%8E%A7%E7%B3%BB%E7%B5%B1%E8%B3%87%E5%AE%89%E6%A8%99%E6%BA%96-%E7%AC%AC%E4%BA%8C%E9%83%A8_%E7%B6%B2%E8%B7%AF%E6%94%9D%E5%BD%B1%E6%A9%9F_3.pdf) | `bfe3f9104fb137b2170ba392b4391d6d2a12ff7b9deff91e5dac6fbc057eaf2b` |
| TAICS TS-0014-3 v1.0:2018 第三部：影像錄影機 | [taics.org.tw](https://www.taics.org.tw/files/FileDownload/20210401_TAICS%20TS%200014-3%20v1.0-%E5%BD%B1%E5%83%8F%E7%9B%A3%E6%8E%A7%E7%B3%BB%E7%B5%B1%E8%B3%87%E5%AE%89%E6%A8%99%E6%BA%96-%E7%AC%AC%E4%B8%89%E9%83%A8_%E5%BD%B1%E5%83%8F%E9%8C%84%E5%BD%B1%E6%A9%9F.pdf) | `35a69dbd5cb1ea8d8e8a002e8c8a03de56d8f722010cbef851d16fa77ffa812b` |
| TAICS TS-0014-4 v1.0:2018 第四部：網路儲存裝置 | [taics.org.tw](https://www.taics.org.tw/files/FileDownload/20210401_TAICS%20TS%200014-4%20v1.0-%E5%BD%B1%E5%83%8F%E7%9B%A3%E6%8E%A7%E7%B3%BB%E7%B5%B1%E8%B3%87%E5%AE%89%E6%A8%99%E6%BA%96-%E7%AC%AC%E5%9B%9B%E9%83%A8_%E7%B6%B2%E8%B7%AF%E5%84%B2%E5%AD%98%E8%A3%9D%E7%BD%AE.pdf) | `6e7464a0c29056d5ba42187abf567cfc6fd77c6dc81b6c934b7796450d029764` |

其他版本與相關文件請見 [TAICS 出版資訊](https://www.taics.org.tw/Publishing.aspx)。

### 重新產生資料

需要 Python 3 與 poppler（提供 `pdftotext`）。將官方 PDF 下載到 `work/`（此目錄不進版控）後執行：

```bash
shasum -a 256 work/*.pdf   # 應與上表相同
python3 scripts/extract-part1.py work/taics-ts-0014-1_20210401.pdf
python3 scripts/extract-part2.py work/taics-ts-0014-2_20210401.pdf
python3 scripts/extract-part3.py work/taics-ts-0014-3_20210401.pdf
python3 scripts/extract-part4.py work/taics-ts-0014-4_20210401.pdf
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

### 部署

GitHub Actions（`.github/workflows/deploy.yml`）在 push 到 `main` 與 pull request 時只做檢查：格式、測試、資料檢查與建置。

**打版本標籤才會部署到 GitHub Pages**：

```bash
git tag v1.0.0
git push origin v1.0.0
```

標籤格式為 `vX.Y.Z`，且必須打在 `main` 上的 commit；打在其他分支的 commit 上會在檢查階段失敗，不會部署。`github-pages` 部署環境也設定為只接受這種標籤，從分支無法部署。

### 專案結構

```
scripts/extract-part*.py   由官方 PDF 產生 JSON（共用函式在 taics_extract.py）
scripts/validate-data.js   資料一致性檢查（單檔與跨檔）
src/data/part1.json        第一部的總表、條文與附錄
src/data/part2–4.json      第二至四部的總表與條文
src/lib/                   檢視合併、等級累進、引用、網址狀態、資料檢查（純函式）
src/components/            裝置選擇、等級切換、總表、詳情面板、頁尾
tests/                     Jest 測試
docs/                      設計文件與實作計畫
```

## 安全性

發現安全弱點時，請依 [SECURITY.md](SECURITY.md) 的說明私下回報，不要開公開的 issue。

## 參與貢獻

歡迎回報條文錯誤或提出改進，請先閱讀 [CONTRIBUTING.md](CONTRIBUTING.md) 與[行為準則](CODE_OF_CONDUCT.md)。

## 授權

程式碼採 [MIT License](LICENSE)。

**適用範圍**：MIT 授權僅適用於本專案的程式碼。`src/data/` 內所收錄的 TAICS TS-0014《影像監控系統資安標準》條文文字**不在**授權範圍內，其著作權歸原權利人（經濟部工業局）所有。

This license covers the source code of this project only. The text of the TAICS TS-0014 standard reproduced under `src/data/` is NOT covered by this license; its copyright remains with the original rights holder.
