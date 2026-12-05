import { buildProfile, reqKey, toChinese } from '../src/lib/profile.js';
import { buildIndex, countRequired, isReqRequired, notesFor } from '../src/lib/standard.js';
import { validateData, validateOverlay } from '../src/lib/validateData.js';
import { loadPart1, loadPart2, clone, findItem } from './helpers.js';

const part1 = loadPart1();
const part2 = loadPart2();

describe('part2.json', () => {
  test('通過單檔與跨檔檢查', () => {
    expect(validateData(part2)).toEqual([]);
    expect(validateOverlay(part1, part2)).toEqual([]);
  });

  test('記錄來源與原文所列的第一部版本', () => {
    expect(part2.source.sha256).toBe(
      'bfe3f9104fb137b2170ba392b4391d6d2a12ff7b9deff91e5dac6fbc057eaf2b',
    );
    expect(part2.basePart).toBe(1);
    expect(part2.citedBase).toBe('TAICS TS-0014-1 v1.0：2018');
  });

  test('23 條條文：19 條依循第一部、4 條新增', () => {
    const reqs = part2.dimensions.flatMap((d) => d.items).flatMap((item) => item.requirements);
    expect(reqs).toHaveLength(23);
    expect(reqs.filter((req) => req.baseRef)).toHaveLength(19);
    expect(reqs.filter((req) => !req.baseRef).map((req) => req.id)).toEqual([
      '5.1.1.2',
      '5.1.3.2',
      '5.3.2.2',
      '5.5.1.2',
    ]);
  });

  test('總表原樣：新增要求的等級', () => {
    expect(findItem(part2, '5.1.1').levels).toEqual({ 1: [], 2: ['5.1.1.2'], 3: [] });
    expect(findItem(part2, '5.1.3').levels).toEqual({ 1: [], 2: ['5.1.3.2'], 3: [] });
    expect(findItem(part2, '5.3.2').levels).toEqual({ 1: [], 2: [], 3: ['5.3.2.2'] });
    expect(findItem(part2, '5.5.1').levels).toEqual({ 1: [], 2: ['5.5.1.2'], 3: [] });
  });

  test('依循條文指向同編號的第一部分項', () => {
    for (const dimension of part2.dimensions) {
      for (const item of dimension.items) {
        const follows = item.requirements.filter((req) => req.baseRef);
        expect(follows).toHaveLength(1);
        expect(follows[0].baseRef).toEqual({ part: 1, item: item.id });
      }
    }
  });
});

describe('validateData / validateOverlay 對第二部的檢查', () => {
  test('依循條文不可列入等級欄位', () => {
    const broken = clone(part2);
    findItem(broken, '5.1.2').levels['1'].push('5.1.2.1');
    expect(validateData(broken)).toContain('條文 5.1.2.1 是依循基礎文件的條文，不應列於等級欄位');
  });

  test('新增要求仍須列於總表', () => {
    const broken = clone(part2);
    findItem(broken, '5.1.1').levels['2'] = [];
    expect(validateData(broken)).toContain('條文 5.1.1.2 未列於總表任何等級');
  });

  test('依循的分項不存在', () => {
    const broken = clone(part2);
    findItem(broken, '5.1.1').requirements[0].baseRef.item = '5.9.9';
    const errors = validateOverlay(part1, broken);
    expect(errors).toContain('第 2 部 5.1.1.1 依循的分項不存在：5.9.9');
    expect(errors).toContain('第 1 部分項 5.1.1 未被第 2 部的依循條文涵蓋');
  });

  test('依循的分項與所在分項不同（兩個分項的依循對象對調）', () => {
    const broken = clone(part2);
    findItem(broken, '5.1.1').requirements[0].baseRef.item = '5.1.2';
    findItem(broken, '5.1.2').requirements[0].baseRef.item = '5.1.1';
    const errors = validateOverlay(part1, broken);
    expect(errors).toContain('第 2 部 5.1.1.1 位於分項 5.1.1，卻依循分項 5.1.2');
    expect(errors).toContain('第 2 部 5.1.2.1 位於分項 5.1.2，卻依循分項 5.1.1');
  });

  test('basePart 不符', () => {
    const broken = clone(part2);
    broken.basePart = 3;
    expect(validateOverlay(part1, broken)).toContain('第 2 部的 basePart 應為 1');
  });
});

describe('reqKey / toChinese', () => {
  test('基礎文件沿用編號，其他部加前綴', () => {
    expect(reqKey(1, '5.5.1.2', 1)).toBe('5.5.1.2');
    expect(reqKey(2, '5.5.1.2', 1)).toBe('p2:5.5.1.2');
  });

  test('部別轉中文數字', () => {
    expect([1, 2, 3, 4].map(toChinese)).toEqual(['一', '二', '三', '四']);
  });
});

describe('一般要求檢視（只有第一部）', () => {
  const profile = buildProfile(part1);
  const index = buildIndex(profile);

  test('內容與第一部相同，條數不變', () => {
    expect(profile.id).toBe(1);
    expect(profile.label).toBe('一般要求');
    expect(profile.notice).toBeNull();
    expect(profile.documents.map((doc) => doc.docId)).toEqual(['TAICS TS-0014-1']);
    expect([1, 2, 3, 'all'].map((level) => countRequired(index, level))).toEqual([35, 44, 54, 54]);
  });

  test('key 等於編號，既有連結不變', () => {
    expect([...index.reqs.keys()].every((key) => /^5\.\d\.\d\.\d+$/.test(key))).toBe(true);
    expect(index.reqs.get('5.2.1.1').levels).toEqual([1, 2]);
  });

  test('不會改到原始資料', () => {
    const before = JSON.stringify(part1);
    buildProfile(part1, part2);
    expect(JSON.stringify(part1)).toBe(before);
  });
});

describe('網路攝影機檢視（第一部＋第二部）', () => {
  const profile = buildProfile(part1, part2);
  const index = buildIndex(profile);

  test('基本資訊與來源文件', () => {
    expect(profile.id).toBe(2);
    expect(profile.label).toBe('網路攝影機');
    expect(profile.subtitle).toBe('網路攝影機（第一部＋第二部）');
    expect(profile.documents.map((doc) => doc.docId)).toEqual([
      'TAICS TS-0014-1',
      'TAICS TS-0014-2',
    ]);
  });

  test('說明文字交代版本落差', () => {
    expect(profile.notice).toContain('第一部 v2.0:2021');
    expect(profile.notice).toContain('第二部 v2.0:2018');
    expect(profile.notice).toContain('TAICS TS-0014-1 v1.0：2018');
  });

  test('條數：1 級 35、2 級 47、3 級 58', () => {
    expect([1, 2, 3, 'all'].map((level) => countRequired(index, level))).toEqual([35, 47, 58, 58]);
  });

  test('構面與分項數不變（第二部沒有新增分項）', () => {
    expect(profile.dimensions).toHaveLength(5);
    expect(index.items.size).toBe(19);
  });

  test('撞號的兩條要求並存且內容不同', () => {
    const base = index.reqs.get('5.5.1.2');
    const added = index.reqs.get('p2:5.5.1.2');
    expect(base.req.part).toBe(1);
    expect(base.levels).toEqual([1]);
    expect(base.req.text).toContain('隱私存取事件');
    expect(added.req.part).toBe(2);
    expect(added.req.id).toBe('5.5.1.2');
    expect(added.levels).toEqual([2]);
    expect(added.req.text).toContain('隱私遮罩');
  });

  test('新增要求併入第一部的分項與等級欄位', () => {
    const { item } = index.items.get('5.5.1');
    expect(item.levels).toEqual({ 1: ['5.5.1.1', '5.5.1.2'], 2: ['p2:5.5.1.2'], 3: [] });
    expect(item.requirements.map((req) => req.key)).toEqual(['5.5.1.1', '5.5.1.2', 'p2:5.5.1.2']);
    expect(index.items.get('5.3.2').item.levels[3]).toEqual(['p2:5.3.2.2']);
  });

  test('依循第一部的條文不成為獨立要求', () => {
    expect(index.reqs.has('p2:5.1.1.1')).toBe(false);
    expect(index.reqs.size).toBe(58);
  });

  test('等級判斷適用於新增要求', () => {
    expect(isReqRequired(index, 'p2:5.1.1.2', 1)).toBe(false);
    expect(isReqRequired(index, 'p2:5.1.1.2', 2)).toBe(true);
    expect(isReqRequired(index, 'p2:5.3.2.2', 2)).toBe(false);
    expect(isReqRequired(index, 'p2:5.3.2.2', 3)).toBe(true);
  });

  test('分項名稱採第一部，第二部名稱不同時加註', () => {
    const { item } = index.items.get('5.2.2');
    expect(item.tableName).toBe('最小化網路與服務安全');
    expect(notesFor(profile.sourceNotes, 'item', '5.2.2')).toEqual([
      '第二部（v2.0:2018）對此分項的名稱為「網路服務連接埠安全」。',
    ]);
    expect(notesFor(profile.sourceNotes, 'item', '5.3.3')).toEqual([
      '第二部（v2.0:2018）對此分項的名稱為總表「通訊協定安全」、內文標題「Wi-Fi 通訊安全」。',
    ]);
  });

  test('名稱相同的分項不加註', () => {
    expect(notesFor(profile.sourceNotes, 'item', '5.1.1')).toEqual([]);
    // 5.4.2 在兩部的總表與內文名稱都一致，只保留第一部原有的那一則
    expect(notesFor(profile.sourceNotes, 'item', '5.4.2')).toHaveLength(1);
  });

  test('第一部的原文註記仍在', () => {
    expect(notesFor(profile.sourceNotes, 'req', '5.2.1.1')).toHaveLength(1);
  });

  test('第二部的備註併入分項並標明出處', () => {
    expect(index.items.get('5.5.1').item.notes).toEqual([
      '（第二部）備註：產品宜於外殼設置狀態指示燈，告知監控功能運行中，避免隱私影像外洩。',
    ]);
  });

  test('第二部沒有自己的構面說明，沿用第一部', () => {
    expect(profile.dimensions.every((dimension) => dimension.descriptionPart === 1)).toBe(true);
    expect(profile.dimensions[4].description).toContain('影像監控裝置之隱私');
  });

  test('附錄沿用第一部', () => {
    expect([...index.appendices.keys()]).toEqual(['A', 'B', 'C']);
  });
});

describe('疊加文件帶來新的構面與分項（第三、四部的情形）', () => {
  const overlay = {
    part: 3,
    version: 'v1.0:2018',
    device: '影像錄影機',
    citedBase: 'TAICS TS-0014-1 v1.0：2018',
    dimensions: [
      {
        id: '5.1',
        name: '實體安全',
        items: [
          {
            id: '5.1.5',
            tableName: '實體備份',
            bodyName: '實體備份',
            levels: { 1: ['5.1.5.1'], 2: [], 3: [] },
            requirements: [{ id: '5.1.5.1', text: '測試用條文', refs: [] }],
            notes: [],
          },
        ],
      },
      {
        id: '5.6',
        name: '應用程式安全',
        items: [
          {
            id: '5.6.1',
            tableName: '應用程式安全',
            bodyName: '應用程式安全',
            levels: { 1: [], 2: ['5.6.1.1'], 3: [] },
            requirements: [{ id: '5.6.1.1', text: '測試用條文', refs: [] }],
            notes: [],
          },
        ],
      },
    ],
    sourceNotes: [],
  };

  const profile = buildProfile(part1, overlay);
  const index = buildIndex(profile);

  test('新分項附加在既有構面之後，新構面附加在最後', () => {
    expect(profile.dimensions.map((dimension) => dimension.id)).toEqual([
      '5.1',
      '5.2',
      '5.3',
      '5.4',
      '5.5',
      '5.6',
    ]);
    expect(profile.dimensions[0].items.at(-1).id).toBe('5.1.5');
    expect(index.reqs.get('p3:5.6.1.1').levels).toEqual([2]);
    expect(index.reqs.get('p3:5.1.5.1').item.tableName).toBe('實體備份');
  });
});
