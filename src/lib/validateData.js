// 資料一致性檢查：確認總表（levels）與條文（requirements）互相對得上，
// 以及所有引用目標都存在。回傳錯誤訊息陣列，空陣列代表通過。

const LEVEL_KEYS = ['1', '2', '3'];
const REQ_ID_PATTERN = /^\d+\.\d+\.\d+\.\d+$/;
const REF_TYPES = ['req', 'item', 'appendix'];

function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

export function validateData(data) {
  const errors = [];

  if (!data || !Array.isArray(data.dimensions) || data.dimensions.length === 0) {
    return ['資料缺少 dimensions'];
  }

  const source = data.source ?? {};
  if (!isNonEmptyString(source.url)) errors.push('source.url 未填');
  if (!/^[0-9a-f]{64}$/.test(source.sha256 ?? '')) errors.push('source.sha256 不是合法的 SHA-256');

  // 先收集所有可被引用的編號
  const reqIds = new Set();
  const itemIds = new Set();
  const appendixIds = new Set((data.appendices ?? []).map((appendix) => appendix.id));

  for (const dimension of data.dimensions) {
    for (const item of dimension.items ?? []) {
      if (itemIds.has(item.id)) errors.push(`分項編號重複：${item.id}`);
      itemIds.add(item.id);
      for (const req of item.requirements ?? []) {
        if (reqIds.has(req.id)) errors.push(`要求編號重複：${req.id}`);
        reqIds.add(req.id);
      }
    }
  }

  const refExists = (ref) => {
    if (ref.type === 'req') return reqIds.has(ref.id);
    if (ref.type === 'item') return itemIds.has(ref.id);
    if (ref.type === 'appendix') return appendixIds.has(ref.id);
    return false;
  };

  for (const dimension of data.dimensions) {
    if (!isNonEmptyString(dimension.name)) errors.push(`構面 ${dimension.id} 沒有名稱`);

    for (const item of dimension.items ?? []) {
      if (!item.id.startsWith(`${dimension.id}.`)) {
        errors.push(`分項 ${item.id} 不屬於構面 ${dimension.id}`);
      }
      if (!isNonEmptyString(item.tableName)) errors.push(`分項 ${item.id} 沒有總表名稱`);

      const requirements = item.requirements ?? [];
      const ownReqIds = new Set(requirements.map((req) => req.id));
      const listedInTable = new Set();

      for (const key of LEVEL_KEYS) {
        const ids = item.levels?.[key];
        if (!Array.isArray(ids)) {
          errors.push(`分項 ${item.id} 缺少 ${key} 級欄位`);
          continue;
        }
        for (const id of ids) {
          listedInTable.add(id);
          if (!ownReqIds.has(id)) errors.push(`總表列出 ${id}（${key} 級），但找不到條文`);
        }
      }

      for (const req of requirements) {
        if (!REQ_ID_PATTERN.test(req.id)) errors.push(`要求編號格式不正確：${req.id}`);
        if (!req.id.startsWith(`${item.id}.`)) {
          errors.push(`要求 ${req.id} 不屬於分項 ${item.id}`);
        }
        if (!listedInTable.has(req.id)) errors.push(`條文 ${req.id} 未列於總表任何等級`);
        if (!isNonEmptyString(req.text)) errors.push(`條文 ${req.id} 內容為空`);

        for (const ref of req.refs ?? []) {
          if (!REF_TYPES.includes(ref.type) || !refExists(ref)) {
            errors.push(`條文 ${req.id} 引用的對象不存在：${ref.type} ${ref.id}`);
          }
        }
      }
    }
  }

  for (const appendix of data.appendices ?? []) {
    if (!isNonEmptyString(appendix.text)) errors.push(`附錄 ${appendix.id} 內容為空`);
  }

  for (const sourceNote of data.sourceNotes ?? []) {
    const target = sourceNote.target ?? {};
    if (!REF_TYPES.includes(target.type) || !refExists(target)) {
      errors.push(`原文註記的對象不存在：${target.type} ${target.id}`);
    }
  }

  return errors;
}
