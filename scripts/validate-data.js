// 檢查 src/data 下的標準資料是否一致；有錯誤時以 exit code 1 結束。
// 用法：npm run validate
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { validateData } from '../src/lib/validateData.js';

const FILES = ['part1.json'];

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

  const errors = validateData(data);
  if (errors.length > 0) {
    failed = true;
    console.error(`[validate] ${file} 有 ${errors.length} 個問題：`);
    for (const message of errors) console.error(`  - ${message}`);
  } else {
    const count = data.dimensions
      .flatMap((dimension) => dimension.items)
      .reduce((sum, item) => sum + item.requirements.length, 0);
    console.log(`[validate] ${file} 通過（${count} 條要求）`);
  }
}

process.exit(failed ? 1 : 0);
