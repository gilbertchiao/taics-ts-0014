import { validateData } from '../src/lib/validateData.js';
import { buildIndex, countRequired } from '../src/lib/standard.js';
import { loadPart1, clone, findItem } from './helpers.js';

const part1 = loadPart1();

describe('part1.json', () => {
  test('通過一致性檢查', () => {
    expect(validateData(part1)).toEqual([]);
  });

  test('記錄來源網址與 SHA-256', () => {
    expect(part1.source.url).toMatch(/^https:\/\/www\.taics\.org\.tw\//);
    expect(part1.source.sha256).toBe(
      '5d989067702fbeda15ec66a18d3f1e4e72d77c23b8a99eb4cac2534dadd9720e',
    );
  });

  test('五個構面、十九個分項、五十四條要求', () => {
    const items = part1.dimensions.flatMap((dimension) => dimension.items);
    expect(part1.dimensions.map((dimension) => dimension.name)).toEqual([
      '實體安全',
      '系統安全',
      '通訊安全',
      '身分鑑別與授權機制安全',
      '隱私保護',
    ]);
    expect(items).toHaveLength(19);
    expect(items.flatMap((item) => item.requirements)).toHaveLength(54);
  });

  test('各等級累進條數（依編號去重）為 35 / 44 / 54', () => {
    const index = buildIndex(part1);
    expect(countRequired(index, 1)).toBe(35);
    expect(countRequired(index, 2)).toBe(44);
    expect(countRequired(index, 3)).toBe(54);
  });

  test('總表原樣：5.2.1.1 同時列於 1 級與 2 級', () => {
    const item = findItem(part1, '5.2.1');
    expect(item.levels).toEqual({ 1: ['5.2.1.1'], 2: ['5.2.1.1'], 3: ['5.2.1.2'] });
  });

  test('總表原樣：5.1.2 的兩條要求在 2 級', () => {
    expect(findItem(part1, '5.1.2').levels).toEqual({ 1: [], 2: ['5.1.2.1', '5.1.2.2'], 3: [] });
  });

  test('總表名稱與內文標題不同時兩者都保留', () => {
    const item = findItem(part1, '5.2.6');
    expect(item.tableName).toBe('操控程式之應用程式安全');
    expect(item.bodyName).toContain('ONVIF');
  });

  test('條文中引用其他條文編號時不會被截斷（5.2.6.1）', () => {
    const req = findItem(part1, '5.2.6').requirements[0];
    expect(req.text).toBe(
      'ONVIF 應用程式介面，應具備身分鑑別機制，且其鑑別機制安全依 5.4.1.1 及 5.4.1.2 之要求。',
    );
    expect(req.refs).toEqual([
      { type: 'req', id: '5.4.1.1' },
      { type: 'req', id: '5.4.1.2' },
    ]);
  });

  test('引用整個分項與附錄', () => {
    const [, second] = findItem(part1, '5.2.6').requirements;
    expect(second.refs).toEqual([{ type: 'item', id: '5.4.2' }]);
    const wifi = findItem(part1, '5.3.3').requirements.find((req) => req.id === '5.3.3.2');
    expect(wifi.refs).toEqual([{ type: 'appendix', id: 'C' }]);
  });

  test('條列以換行保留（5.4.2.4 的 (a)(b)(c)）', () => {
    const req = findItem(part1, '5.4.2').requirements.find((entry) => entry.id === '5.4.2.4');
    const lines = req.text.split('\n');
    expect(lines).toHaveLength(4);
    expect(lines[1]).toMatch(/^\(a\) /);
    expect(lines[3]).toMatch(/^\(c\) /);
  });

  test('備考掛在所屬分項（5.4.2）', () => {
    expect(findItem(part1, '5.4.2').notes).toHaveLength(1);
    expect(findItem(part1, '5.4.2').notes[0]).toMatch(/^備考：/);
  });

  test('附錄 A、B、C 皆為規定附錄且有內容', () => {
    expect(part1.appendices.map((appendix) => [appendix.id, appendix.kind])).toEqual([
      ['A', '規定'],
      ['B', '規定'],
      ['C', '規定'],
    ]);
  });
});

describe('validateData 能抓出各類問題', () => {
  test('資料結構不對', () => {
    expect(validateData(null)).toEqual(['資料缺少 dimensions']);
    expect(validateData({ dimensions: [] })).toEqual(['資料缺少 dimensions']);
  });

  test('總表列出的編號沒有條文', () => {
    const broken = clone(part1);
    findItem(broken, '5.1.1').levels['2'].push('5.1.1.9');
    expect(validateData(broken)).toContain('總表列出 5.1.1.9（2 級），但找不到條文');
  });

  test('條文未列於總表', () => {
    const broken = clone(part1);
    findItem(broken, '5.1.1').levels['1'] = [];
    expect(validateData(broken)).toContain('條文 5.1.1.1 未列於總表任何等級');
  });

  test('要求編號不屬於所在分項', () => {
    const broken = clone(part1);
    const item = findItem(broken, '5.1.3');
    item.requirements[0].id = '5.9.9.1';
    item.levels['1'] = ['5.9.9.1'];
    expect(validateData(broken)).toContain('要求 5.9.9.1 不屬於分項 5.1.3');
  });

  test('引用對象不存在', () => {
    const broken = clone(part1);
    findItem(broken, '5.1.1').requirements[0].refs.push({ type: 'appendix', id: 'Z' });
    expect(validateData(broken)).toContain('條文 5.1.1.1 引用的對象不存在：appendix Z');
  });

  test('條文內容為空', () => {
    const broken = clone(part1);
    findItem(broken, '5.1.1').requirements[0].text = '  ';
    expect(validateData(broken)).toContain('條文 5.1.1.1 內容為空');
  });

  test('要求編號重複', () => {
    const broken = clone(part1);
    const item = findItem(broken, '5.1.2');
    item.requirements[1].id = '5.1.2.1';
    expect(validateData(broken)).toContain('要求編號重複：5.1.2.1');
  });

  test('SHA-256 格式不對', () => {
    const broken = clone(part1);
    broken.source.sha256 = 'abc';
    expect(validateData(broken)).toContain('source.sha256 不是合法的 SHA-256');
  });

  test('原文註記指向不存在的對象', () => {
    const broken = clone(part1);
    broken.sourceNotes.push({ target: { type: 'req', id: '9.9.9.9' }, note: 'x' });
    expect(validateData(broken)).toContain('原文註記的對象不存在：req 9.9.9.9');
  });
});
