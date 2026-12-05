import { DEFAULT_STATE, formatHash, parseHash } from '../src/lib/route.js';
import { buildIndex } from '../src/lib/standard.js';
import { buildProfile } from '../src/lib/profile.js';
import { loadPart1, loadPart2 } from './helpers.js';

const part1 = loadPart1();
// 各檢視的索引：1 = 一般要求，2 = 網路攝影機（第一部＋第二部）
const index = {
  1: buildIndex(buildProfile(part1)),
  2: buildIndex(buildProfile(part1, loadPart2())),
};

describe('parseHash', () => {
  test('解析等級與要求', () => {
    expect(parseHash('#/p1/level/2/req/5.2.3.3', index)).toEqual({
      part: 1,
      level: 2,
      target: { type: 'req', id: '5.2.3.3' },
    });
  });

  test('解析分項與附錄', () => {
    expect(parseHash('#/p1/level/all/item/5.2.6', index).target).toEqual({
      type: 'item',
      id: '5.2.6',
    });
    expect(parseHash('#/p1/level/1/appendix/A', index)).toEqual({
      part: 1,
      level: 1,
      target: { type: 'appendix', id: 'A' },
    });
  });

  test('只有等級、沒有目標', () => {
    expect(parseHash('#/p1/level/3', index)).toEqual({ part: 1, level: 3, target: null });
    expect(parseHash('#/p1/level/all/', index)).toEqual({ part: 1, level: 'all', target: null });
  });

  test.each([
    ['空字串', ''],
    ['只有井號', '#'],
    ['亂碼', '#/whatever'],
    ['非法等級', '#/p1/level/4'],
    ['等級為 0', '#/p1/level/0/req/5.1.1.1'],
    ['不存在的檢視', '#/p9/level/1/req/5.1.1.1'],
    ['檢視編號為 0', '#/p0/level/1'],
    ['夾帶標籤', '#/p1/level/1/req/<script>'],
    ['undefined', undefined],
  ])('%s 回到預設畫面', (_name, hash) => {
    expect(parseHash(hash, index)).toEqual({ part: 1, level: 'all', target: null });
  });

  test('編號不存在時保留等級並關閉面板', () => {
    expect(parseHash('#/p1/level/2/req/5.9.9.9', index)).toEqual({
      part: 1,
      level: 2,
      target: null,
    });
  });

  test('目標種類與編號不相符或種類未知時關閉面板', () => {
    expect(parseHash('#/p1/level/2/item/5.2.3.3', index).target).toBeNull();
    expect(parseHash('#/p1/level/2/term/3.1', index)).toEqual({ part: 1, level: 2, target: null });
  });

  test('每次回傳新的物件，不會改到預設值', () => {
    const state = parseHash('', index);
    state.level = 3;
    expect(DEFAULT_STATE.level).toBe('all');
    expect(parseHash('', index).level).toBe('all');
  });
});

describe('網路攝影機檢視（p2）', () => {
  test('第二部新增的要求以 p2: 前綴識別', () => {
    expect(parseHash('#/p2/level/2/req/p2:5.5.1.2', index)).toEqual({
      part: 2,
      level: 2,
      target: { type: 'req', id: 'p2:5.5.1.2' },
    });
  });

  test('同編號的第一部要求在此檢視中仍以原編號開啟', () => {
    expect(parseHash('#/p2/level/1/req/5.5.1.2', index).target).toEqual({
      type: 'req',
      id: '5.5.1.2',
    });
  });

  test('第二部的要求不存在於一般要求檢視', () => {
    expect(parseHash('#/p1/level/2/req/p2:5.5.1.2', index)).toEqual({
      part: 1,
      level: 2,
      target: null,
    });
  });
});

describe('formatHash', () => {
  test('有無目標', () => {
    expect(formatHash({ part: 1, level: 'all', target: null })).toBe('#/p1/level/all');
    expect(formatHash({ part: 1, level: 2, target: { type: 'req', id: '5.2.3.3' } })).toBe(
      '#/p1/level/2/req/5.2.3.3',
    );
  });

  test.each([
    '#/p1/level/all',
    '#/p1/level/1',
    '#/p1/level/2/req/5.2.3.3',
    '#/p1/level/3/item/5.4.2',
    '#/p1/level/1/appendix/C',
    '#/p2/level/3/req/p2:5.3.2.2',
    '#/p2/level/all/item/5.1.1',
  ])('%s 可往返', (hash) => {
    expect(formatHash(parseHash(hash, index))).toBe(hash);
  });
});
