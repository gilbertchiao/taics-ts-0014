// 測試共用：以 fs 讀取資料檔（避免依賴各執行環境對 JSON import 的支援差異）
import { readFileSync } from 'node:fs';

export function loadPart1() {
  return JSON.parse(readFileSync(new URL('../src/data/part1.json', import.meta.url), 'utf8'));
}

/** 深層複製，讓測試可以安全地改壞資料 */
export function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

/** 依編號取出分項（測試用） */
export function findItem(data, itemId) {
  for (const dimension of data.dimensions) {
    const item = dimension.items.find((candidate) => candidate.id === itemId);
    if (item) return item;
  }
  throw new Error(`找不到分項 ${itemId}`);
}
