// 標準資料的查詢與等級計算（純函式，不依賴 Vue）

export const LEVELS = [1, 2, 3];

/**
 * 建立查詢索引。
 * - reqs：要求的 key -> { req, item, dimension, levels }，levels 為該條在總表出現的所有等級（由小到大）
 *   key 由 buildProfile 產生（第一部沿用編號，其他部為 p<部>:<編號>）；未經 buildProfile 的原始資料則退回用編號
 * - items：分項編號 -> { item, dimension }
 * - appendices：附錄代號 -> 附錄
 */
export function buildIndex(data) {
  const reqs = new Map();
  const items = new Map();
  const appendices = new Map();

  for (const dimension of data.dimensions) {
    for (const item of dimension.items) {
      items.set(item.id, { item, dimension });
      for (const req of item.requirements) {
        // 同一編號可能列於多個等級（例如 5.2.1.1 同時在 1 級與 2 級）
        const key = req.key ?? req.id;
        const levels = LEVELS.filter((level) => item.levels[String(level)].includes(key));
        reqs.set(key, { req, item, dimension, levels });
      }
    }
  }

  for (const appendix of data.appendices ?? []) {
    appendices.set(appendix.id, appendix);
  }

  return { reqs, items, appendices };
}

/**
 * 等級是累進的：選 2 級時，1 級與 2 級的欄位都算「需符合」。
 * selected 為 'all' 時不做篩選。
 */
export function isLevelActive(cellLevel, selected) {
  return selected === 'all' || cellLevel <= selected;
}

/** 某條要求在選定等級下是否需符合（以它出現的最低等級判斷）。 */
export function isReqRequired(index, id, selected) {
  const entry = index.reqs.get(id);
  if (!entry || entry.levels.length === 0) return false;
  return isLevelActive(entry.levels[0], selected);
}

/** 選定等級下需符合的條文數；Map 以編號為 key，天然去重。 */
export function countRequired(index, selected) {
  let count = 0;
  for (const id of index.reqs.keys()) {
    if (isReqRequired(index, id, selected)) count += 1;
  }
  return count;
}

/** 檢查引用或路由目標是否存在於索引中。 */
export function targetExists(index, target) {
  if (!target) return false;
  if (target.type === 'req') return index.reqs.has(target.id);
  if (target.type === 'item') return index.items.has(target.id);
  if (target.type === 'appendix') return index.appendices.has(target.id);
  return false;
}

/** 找出附掛在指定對象上的原文註記。 */
export function notesFor(sourceNotes, type, id) {
  return (sourceNotes ?? [])
    .filter((entry) => entry.target.type === type && entry.target.id === id)
    .map((entry) => entry.note);
}
