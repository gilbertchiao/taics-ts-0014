// 第三部（影像錄影機）與第四部（網路儲存裝置）的資料與合併檢視
import { buildProfile } from '../src/lib/profile.js';
import { buildIndex, countRequired, notesFor } from '../src/lib/standard.js';
import { formatHash, parseHash } from '../src/lib/route.js';
import { validateData, validateOverlay } from '../src/lib/validateData.js';
import { loadPart1, loadPart3, loadPart4, clone, findItem } from './helpers.js';

const part1 = loadPart1();
const part3 = loadPart3();
const part4 = loadPart4();

const NEW_REQUIREMENTS = [
  '5.1.1.2',
  '5.1.5.1',
  '5.1.5.2',
  '5.1.5.3',
  '5.2.7.2',
  '5.2.8.1',
  '5.2.8.2',
  '5.2.9.1',
  '5.2.9.2',
  '5.5.1.2',
  '5.6.1.1',
  '5.6.1.2',
];

function newRequirementIds(data) {
  return data.dimensions
    .flatMap((dimension) => dimension.items)
    .flatMap((item) => item.requirements)
    .filter((req) => !req.baseRef)
    .map((req) => req.id);
}

describe.each([
  [3, part3, '影像錄影機', '35a69dbd5cb1ea8d8e8a002e8c8a03de56d8f722010cbef851d16fa77ffa812b'],
  [4, part4, '網路儲存裝置', '6e7464a0c29056d5ba42187abf567cfc6fd77c6dc81b6c934b7796450d029764'],
])('part%i.json', (number, data, device, sha256) => {
  test('通過單檔與跨檔檢查', () => {
    expect(validateData(data)).toEqual([]);
    expect(validateOverlay(part1, data)).toEqual([]);
  });

  test('來源與基本資訊', () => {
    expect(data.part).toBe(number);
    expect(data.device).toBe(device);
    expect(data.version).toBe('v1.0:2018');
    expect(data.source.sha256).toBe(sha256);
    expect(data.source.url).toMatch(/^https:\/\/www\.taics\.org\.tw\//);
    expect(data.citedBase).toMatch(/^TAICS TS-0014-1 v1\.0[:：]2018$/);
  });

  test('31 條條文：19 條依循第一部、12 條新增', () => {
    const all = data.dimensions.flatMap((d) => d.items).flatMap((item) => item.requirements);
    expect(all).toHaveLength(31);
    expect(all.filter((req) => req.baseRef)).toHaveLength(19);
    expect(newRequirementIds(data)).toEqual(NEW_REQUIREMENTS);
  });

  test('總表原樣：新增分項與構面的等級', () => {
    expect(findItem(data, '5.1.1').levels).toEqual({ 1: [], 2: ['5.1.1.2'], 3: [] });
    expect(findItem(data, '5.1.5').levels).toEqual({
      1: ['5.1.5.1'],
      2: ['5.1.5.2'],
      3: ['5.1.5.3'],
    });
    expect(findItem(data, '5.2.7').levels).toEqual({ 1: ['5.2.7.2'], 2: [], 3: [] });
    expect(findItem(data, '5.2.8').levels).toEqual({ 1: [], 2: ['5.2.8.1', '5.2.8.2'], 3: [] });
    expect(findItem(data, '5.2.9').levels).toEqual({ 1: ['5.2.9.1'], 2: [], 3: ['5.2.9.2'] });
    expect(findItem(data, '5.5.1').levels).toEqual({ 1: [], 2: ['5.5.1.2'], 3: [] });
    expect(findItem(data, '5.6.1').levels).toEqual({ 1: [], 2: ['5.6.1.1'], 3: ['5.6.1.2'] });
  });

  test('第六個構面「應用程式安全」有原文說明', () => {
    const dimension = data.dimensions.at(-1);
    expect(dimension.id).toBe('5.6');
    expect(dimension.name).toBe('應用程式安全');
    expect(dimension.description).toContain('出廠預載應用程式');
  });

  test('實體備份的備註掛在分項上', () => {
    expect(findItem(data, '5.1.5').notes).toEqual([
      '備註：產品宜主動偵測外部儲存備份裝置是否夾帶病毒。',
    ]);
  });
});

describe('第三部與第四部的差異照原文保留', () => {
  const text = (data, itemId, reqId) =>
    findItem(data, itemId).requirements.find((req) => req.id === reqId).text;

  test('5.2.9.2 的用語不同', () => {
    expect(text(part3, '5.2.9', '5.2.9.2')).toContain('須支援加密保護');
    expect(text(part4, '5.2.9', '5.2.9.2')).toContain('預設須加密保護');
  });

  test('5.6.1.1 的標點不同', () => {
    expect(text(part3, '5.6.1', '5.6.1.1')).toContain('exe 檔及網頁原始碼');
    expect(text(part4, '5.6.1', '5.6.1.1')).toContain('exe 檔、及網頁原始碼');
  });

  test('第三部的 5.5.1.2 有內容', () => {
    const req = findItem(part3, '5.5.1').requirements.find((entry) => entry.id === '5.5.1.2');
    expect(req.missingInBody).toBeUndefined();
    expect(req.text).toContain('隱私遮罩');
  });

  test('第四部的 5.5.1.2 總表有列、內文沒有：收錄為空白條文並加註', () => {
    const req = findItem(part4, '5.5.1').requirements.find((entry) => entry.id === '5.5.1.2');
    expect(req).toEqual({ id: '5.5.1.2', text: '', refs: [], missingInBody: true });
    expect(notesFor(part4.sourceNotes, 'req', '5.5.1.2')).toHaveLength(1);
  });
});

describe('validateData 對內文缺漏條文的檢查', () => {
  test('沒有標記的空白條文仍會報錯', () => {
    const broken = clone(part4);
    delete findItem(broken, '5.5.1').requirements.find((req) => req.id === '5.5.1.2').missingInBody;
    expect(validateData(broken)).toContain('條文 5.5.1.2 內容為空');
  });

  test('標為內文缺漏卻有內容會報錯', () => {
    const broken = clone(part4);
    findItem(broken, '5.5.1').requirements.find((req) => req.id === '5.5.1.2').text = '有內容';
    expect(validateData(broken)).toContain('條文 5.5.1.2 標為內文缺漏，卻有內容');
  });
});

describe.each([
  [3, part3, '影像錄影機', '三'],
  [4, part4, '網路儲存裝置', '四'],
])('檢視 p%i', (number, data, device, chinese) => {
  const profile = buildProfile(part1, data);
  const index = buildIndex(profile);
  const prefix = `p${number}:`;

  test('基本資訊', () => {
    expect(profile.id).toBe(number);
    expect(profile.label).toBe(device);
    expect(profile.subtitle).toBe(`${device}（第一部＋第${chinese}部）`);
    expect(profile.notice).toContain(`第${chinese}部 v1.0:2018`);
    expect(profile.documents.map((doc) => doc.part)).toEqual([1, number]);
  });

  test('條數：1 級 38、2 級 53、3 級 66', () => {
    expect([1, 2, 3, 'all'].map((level) => countRequired(index, level))).toEqual([38, 53, 66, 66]);
  });

  test('六個構面、23 個分項，新分項排在所屬構面最後', () => {
    expect(profile.dimensions.map((dimension) => dimension.name)).toEqual([
      '實體安全',
      '系統安全',
      '通訊安全',
      '身分鑑別與授權機制安全',
      '隱私保護',
      '應用程式安全',
    ]);
    expect(index.items.size).toBe(23);
    expect(profile.dimensions[0].items.map((item) => item.id)).toEqual([
      '5.1.1',
      '5.1.2',
      '5.1.3',
      '5.1.4',
      '5.1.5',
    ]);
    expect(profile.dimensions[1].items.slice(-2).map((item) => item.tableName)).toEqual([
      '儲存安全',
      '系統備份安全',
    ]);
    expect(profile.dimensions.at(-1).description).toContain('出廠預載應用程式');
  });

  test('構面說明採用該裝置文件的原文並標明出處', () => {
    const privacy = profile.dimensions.find((dimension) => dimension.id === '5.5');
    expect(privacy.descriptionPart).toBe(number);
    expect(privacy.description).toMatch(new RegExp(`^${device}之隱私`));
    expect(profile.dimensions.every((dimension) => dimension.descriptionPart === number)).toBe(
      true,
    );
  });

  test('新增要求都帶部別前綴，第一部的要求維持原編號', () => {
    for (const id of NEW_REQUIREMENTS) {
      expect(index.reqs.get(`${prefix}${id}`).req.part).toBe(number);
    }
    expect(index.reqs.get('5.2.7.2').req.part).toBe(1);
    expect(index.reqs.get('5.2.7.2').req.text).toContain('權限控管機制');
    expect(index.reqs.get(`${prefix}5.2.7.2`).req.text).toContain('影像檔案寫入行為');
  });

  test('併入既有分項的等級欄位', () => {
    expect(index.items.get('5.2.7').item.levels).toEqual({
      1: ['5.2.7.1', '5.2.7.2', '5.2.7.3', `${prefix}5.2.7.2`],
      2: [],
      3: [],
    });
  });

  test('新分項不產生名稱註記；既有分項名稱不同時才加註', () => {
    expect(notesFor(profile.sourceNotes, 'item', '5.1.5')).toEqual([]);
    expect(notesFor(profile.sourceNotes, 'item', '5.2.7')).toEqual([
      `第${chinese}部（v1.0:2018）對此分項的名稱為「日誌檔與警示」。`,
    ]);
  });

  test('網址可往返', () => {
    const indexes = { [number]: index };
    const hash = `#/p${number}/level/2/req/${prefix}5.6.1.1`;
    expect(formatHash(parseHash(hash, indexes))).toBe(hash);
    expect(parseHash(`#/p${number}/level/1/item/5.6.1`, indexes).target).toEqual({
      type: 'item',
      id: '5.6.1',
    });
  });
});

describe('網路儲存裝置檢視中的缺漏條文', () => {
  const profile = buildProfile(part1, part4);
  const index = buildIndex(profile);

  test('仍列於 2 級並帶有標記與註記', () => {
    const entry = index.reqs.get('p4:5.5.1.2');
    expect(entry.levels).toEqual([2]);
    expect(entry.req.missingInBody).toBe(true);
    expect(notesFor(profile.sourceNotes, 'req', 'p4:5.5.1.2')).toEqual([
      '第四部的總表在 2 級列有 5.5.1.2，但內文沒有這一條。（第三部影像錄影機的 5.5.1.2 為隱私遮罩要求。）',
    ]);
  });

  test('構面說明的原文出入掛在 5.6.1', () => {
    expect(notesFor(profile.sourceNotes, 'item', '5.6.1')).toEqual([
      '第四部對「應用程式安全」構面的說明，原文寫作「影像錄影機之出廠預載應用程式」。',
    ]);
  });
});
