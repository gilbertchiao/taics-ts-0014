import {
  LEVELS,
  buildIndex,
  countRequired,
  isLevelActive,
  isReqRequired,
  notesFor,
  targetExists,
} from '../src/lib/standard.js';
import { loadPart1 } from './helpers.js';

const part1 = loadPart1();
const index = buildIndex(part1);

describe('buildIndex', () => {
  test('可由要求編號找到所屬分項與構面', () => {
    const entry = index.reqs.get('5.2.3.3');
    expect(entry.item.id).toBe('5.2.3');
    expect(entry.dimension.name).toBe('系統安全');
    expect(entry.levels).toEqual([1]);
  });

  test('列於多個等級的要求，levels 全部列出', () => {
    expect(index.reqs.get('5.2.1.1').levels).toEqual([1, 2]);
  });

  test('索引涵蓋全部分項與附錄', () => {
    expect(index.items.size).toBe(19);
    expect([...index.appendices.keys()]).toEqual(['A', 'B', 'C']);
  });
});

describe('等級累進', () => {
  test('LEVELS 為 1 到 3', () => {
    expect(LEVELS).toEqual([1, 2, 3]);
  });

  test('選定等級以下的欄位都算需符合', () => {
    expect(isLevelActive(1, 2)).toBe(true);
    expect(isLevelActive(2, 2)).toBe(true);
    expect(isLevelActive(3, 2)).toBe(false);
  });

  test("'all' 不做篩選", () => {
    expect(LEVELS.every((level) => isLevelActive(level, 'all'))).toBe(true);
  });

  test('要求以其最低等級判斷是否需符合', () => {
    expect(isReqRequired(index, '5.2.1.1', 1)).toBe(true); // 同列 1、2 級
    expect(isReqRequired(index, '5.1.2.1', 1)).toBe(false); // 2 級
    expect(isReqRequired(index, '5.1.2.1', 2)).toBe(true);
    expect(isReqRequired(index, '5.1.4.1', 2)).toBe(false); // 3 級
    expect(isReqRequired(index, '5.1.4.1', 3)).toBe(true);
  });

  test('不存在的編號不算需符合', () => {
    expect(isReqRequired(index, '9.9.9.9', 'all')).toBe(false);
  });

  test("countRequired('all') 等於要求總數，且去重", () => {
    expect(countRequired(index, 'all')).toBe(54);
    expect(countRequired(index, 3)).toBe(54);
  });
});

describe('targetExists', () => {
  test('依種類查詢', () => {
    expect(targetExists(index, { type: 'req', id: '5.5.2.3' })).toBe(true);
    expect(targetExists(index, { type: 'item', id: '5.4.2' })).toBe(true);
    expect(targetExists(index, { type: 'appendix', id: 'B' })).toBe(true);
  });

  test('種類與編號不相符、未知種類、空值皆為 false', () => {
    expect(targetExists(index, { type: 'req', id: '5.4.2' })).toBe(false);
    expect(targetExists(index, { type: 'appendix', id: 'D' })).toBe(false);
    expect(targetExists(index, { type: 'term', id: '3.1' })).toBe(false);
    expect(targetExists(index, null)).toBe(false);
  });
});

describe('notesFor', () => {
  test('取出掛在指定對象上的原文註記', () => {
    expect(notesFor(part1.sourceNotes, 'req', '5.2.1.1')).toEqual([
      '總表中此條同時列於 1 級與 2 級。',
    ]);
    expect(notesFor(part1.sourceNotes, 'item', '5.2.6')).toHaveLength(1);
  });

  test('沒有註記時回傳空陣列', () => {
    expect(notesFor(part1.sourceNotes, 'req', '5.1.1.1')).toEqual([]);
    expect(notesFor(undefined, 'req', '5.1.1.1')).toEqual([]);
  });
});
