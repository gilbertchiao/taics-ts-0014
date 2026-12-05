// 檢查 src/data 下的標準資料是否一致；有錯誤時以 exit code 1 結束。
// 用法：npm run validate
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { validateData, validateOverlay } from '../src/lib/validateData.js';

const FILES = ['part1.json', 'part2.json', 'part3.json', 'part4.json'];
// 疊加關係：[基礎文件, 疊加文件]
const OVERLAYS = [
  ['part1.json', 'part2.json'],
  ['part1.json', 'part3.json'],
  ['part1.json', 'part4.json'],
];

const loaded = new Map();

let failed = false;

for (const file of FILES) {
  const path = fileURLToPath(new URL(`../src/data/${file}`, import.meta.url));

  let data;
  try {
    data = JSON.parse(readFileSync(path, 'utf8'));
  } catch (error) {
    console.error(`[validate] 無法讀取或解析 ${file}：${error.message}`);
    failed = true;
    continue;
  }

  loaded.set(file, data);

  const errors = validateData(data);
  if (errors.length > 0) {
    failed = true;
    console.error(`[validate] ${file} 有 ${errors.length} 個問題：`);
    for (const message of errors) console.error(`  - ${message}`);
  } else {
    const count = data.dimensions
      .flatMap((dimension) => dimension.items)
      .reduce((sum, item) => sum + item.requirements.length, 0);
    console.log(`[validate] ${file} 通過（${count} 條條文）`);
  }
}

for (const [baseFile, overlayFile] of OVERLAYS) {
  if (!loaded.has(baseFile) || !loaded.has(overlayFile)) continue; // 讀檔失敗已在上面回報

  const errors = validateOverlay(loaded.get(baseFile), loaded.get(overlayFile));
  if (errors.length > 0) {
    failed = true;
    console.error(`[validate] ${overlayFile} 疊加於 ${baseFile} 有 ${errors.length} 個問題：`);
    for (const message of errors) console.error(`  - ${message}`);
  } else {
    console.log(`[validate] ${overlayFile} 疊加於 ${baseFile} 通過`);
  }
}

process.exit(failed ? 1 : 0);
