// 測試共用：以 fs 讀取資料檔（避免依賴各執行環境對 JSON import 的支援差異）
import { readFileSync } from 'node:fs';

function load(file) {
  return JSON.parse(readFileSync(new URL(`../src/data/${file}`, import.meta.url), 'utf8'));
}

export function loadPart1() {
  return load('part1.json');
}

export function loadPart2() {
  return load('part2.json');
}

export function loadPart3() {
  return load('part3.json');
}

export function loadPart4() {
  return load('part4.json');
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
