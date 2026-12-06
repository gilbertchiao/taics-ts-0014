# 參與貢獻

感謝你願意協助改進這個專案。參與前請先閱讀[行為準則](CODE_OF_CONDUCT.md)。

## 回報問題

| 情況 | 管道 |
| --- | --- |
| 條文、總表或等級配置與官方 PDF 不一致 | [開 issue](https://github.com/gilbertchiao/taics-ts-0014/issues/new/choose)，選「條文內容錯誤」 |
| 侵權告知或下架請求 | [開 issue](https://github.com/gilbertchiao/taics-ts-0014/issues/new/choose)，選「侵權告知／下架請求」 |
| 功能建議、程式錯誤 | 開一般 issue |
| 安全弱點 | 依 [SECURITY.md](SECURITY.md) 私下回報，不要開公開的 issue |

TS-0014 標準本身的內容問題，請洽發行單位台灣資通產業標準協會。

## 條文資料的原則

`src/data/*.json` 是由官方 PDF 擷取產生的，**請不要直接手動修改**：

- 條文一律照原文收錄，不改寫、不補寫、不修正原文的用字。
- 原文前後不一致的地方照實呈現，另以「原文註記」（`sourceNotes`）說明。
- 要修正擷取錯誤，請改 `scripts/` 內的擷取腳本，再重新產生 JSON。
- 官方 PDF 不納入版控，也請不要提交到 repo。腳本會先比對 PDF 的 SHA-256，確認來源正確才擷取。

重新產生資料的方式見 [README](README.md#重新產生資料)。

## 開發環境

需要 Node.js 20 以上（CI 使用 24）；重新產生資料另需 Python 3 與 poppler（`pdftotext`）。

```bash
npm install
npm run dev        # 開發伺服器
npm test           # Jest 測試
npm run validate   # 檢查資料（總表與條文的一致性）
npm run build      # 檢查資料後建置
npm run format     # Prettier 格式化
```

## 提交 pull request

1. 從 `main` 開分支，一個 PR 只處理一件事。
2. 送出前請確認以下指令都通過（CI 會執行同一組檢查）：

   ```bash
   npm run format:check
   npm test
   npm run build
   ```

3. 改動行為時請補上或更新測試。
4. Commit 訊息採 [Conventional Commits](https://www.conventionalcommits.org/)，例如 `fix: correct level of 5.2.7.2 in part 3`。
5. 請不要在 commit、程式碼或文件中留下個人資料、本機路徑、token 等不宜公開的資訊。

程式碼風格：JavaScript（不使用 TypeScript）、Vue 3 單檔元件、Prettier 格式化；註解使用繁體中文；圖示使用 icon 套件，不使用 emoji。

## 版本與部署

合併到 `main` 不會部署。維護者在 `main` 上打 `vX.Y.Z` 標籤時，才會部署到 GitHub Pages。

## 授權

你提交的程式碼將以 [MIT License](LICENSE) 授權。標準條文不在授權範圍內，詳見 [README](README.md#授權)。
