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
        // 「依循基礎文件」的條文（baseRef）在原總表該格為「-」，不應列入等級欄位
        if (req.baseRef) {
          if (listedInTable.has(req.id)) {
            errors.push(`條文 ${req.id} 是依循基礎文件的條文，不應列於等級欄位`);
          }
        } else if (!listedInTable.has(req.id)) {
          errors.push(`條文 ${req.id} 未列於總表任何等級`);
        }
        // missingInBody：原文總表列有此編號、內文卻沒有這一條，照實收錄為空白條文
        if (req.missingInBody) {
          if (isNonEmptyString(req.text)) errors.push(`條文 ${req.id} 標為內文缺漏，卻有內容`);
        } else if (!isNonEmptyString(req.text)) {
          errors.push(`條文 ${req.id} 內容為空`);
        }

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

/**
 * 跨檔檢查：overlay（如第二部）疊在 base（第一部）上是否成立。
 * - overlay 宣告的 basePart 必須是 base
 * - 每個 baseRef 指向的 base 分項都存在，且與條文所在的分項同編號
 * - base 的每個分項都被 overlay 的「依循」條文涵蓋（合併檢視的依據）
 */
export function validateOverlay(base, overlay) {
  const errors = [];

  if (overlay.basePart !== base.part) {
    errors.push(`第 ${overlay.part} 部的 basePart 應為 ${base.part}`);
  }

  const baseItemIds = new Set(
    base.dimensions.flatMap((dimension) => dimension.items.map((item) => item.id)),
  );
  const covered = new Set();

  for (const dimension of overlay.dimensions) {
    for (const item of dimension.items) {
      for (const req of item.requirements) {
        if (!req.baseRef) continue;
        if (req.baseRef.part !== base.part || !baseItemIds.has(req.baseRef.item)) {
          errors.push(`第 ${overlay.part} 部 ${req.id} 依循的分項不存在：${req.baseRef.item}`);
        } else if (req.baseRef.item !== item.id) {
          // 合併是依分項編號進行的，依循的對象必須就是同編號的分項，否則檢視宣稱的依循關係不成立
          errors.push(
            `第 ${overlay.part} 部 ${req.id} 位於分項 ${item.id}，卻依循分項 ${req.baseRef.item}`,
          );
        } else {
          covered.add(req.baseRef.item);
        }
      }
    }
  }

  for (const itemId of baseItemIds) {
    if (!covered.has(itemId)) {
      errors.push(`第 ${base.part} 部分項 ${itemId} 未被第 ${overlay.part} 部的依循條文涵蓋`);
    }
  }

  return errors;
}
