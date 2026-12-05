// 檢視（profile）：把一份基礎文件（第一部）與可選的疊加文件（如第二部網路攝影機）
// 合併成畫面使用的資料。合併是本站的整理，不是原文樣貌，因此另外產生說明文字。

/** 要求的全域 key：基礎文件沿用編號（既有連結不變），其他部加上部別前綴 */
export function reqKey(part, id, basePart) {
  return part === basePart ? id : `p${part}:${id}`;
}

function documentInfo(data) {
  return {
    part: data.part,
    docId: data.docId,
    version: data.version,
    title: data.title,
    publisher: data.publisher,
    source: data.source,
  };
}

function cloneRequirement(req, part, basePart) {
  return { ...req, key: reqKey(part, req.id, basePart), part };
}

function cloneItem(item, part, basePart) {
  const toKey = (id) => reqKey(part, id, basePart);
  return {
    id: item.id,
    tableName: item.tableName,
    bodyName: item.bodyName,
    levels: {
      1: item.levels['1'].map(toKey),
      2: item.levels['2'].map(toKey),
      3: item.levels['3'].map(toKey),
    },
    // 「依循基礎文件」的條文不是獨立要求，其內容就是基礎文件該分項的全部要求
    requirements: item.requirements
      .filter((req) => !req.baseRef)
      .map((req) => cloneRequirement(req, part, basePart)),
    notes: [...(item.notes ?? [])],
  };
}

function withKeys(sourceNotes, part, basePart) {
  return (sourceNotes ?? []).map((entry) => ({
    note: entry.note,
    target:
      entry.target.type === 'req'
        ? { type: 'req', id: reqKey(part, entry.target.id, basePart) }
        : { ...entry.target },
  }));
}

/**
 * 建立檢視。
 * @param {object} base    基礎文件（第一部）
 * @param {object} [overlay] 疊加文件（如第二部）；省略時即為基礎文件本身的檢視
 * @returns {{ id, label, subtitle, notice, basePart, documents, copyright,
 *             dimensions, appendices, sourceNotes }}
 */
export function buildProfile(base, overlay = null) {
  const basePart = base.part;

  const dimensions = base.dimensions.map((dimension) => ({
    id: dimension.id,
    name: dimension.name,
    description: dimension.description ?? '',
    descriptionPart: basePart, // 說明文字出自哪一部
    items: dimension.items.map((item) => cloneItem(item, basePart, basePart)),
  }));
  const sourceNotes = withKeys(base.sourceNotes, basePart, basePart);

  if (!overlay) {
    return {
      id: basePart,
      label: '一般要求',
      subtitle: '第一部：一般要求',
      notice: null,
      basePart,
      documents: [documentInfo(base)],
      copyright: base.copyright,
      dimensions,
      appendices: base.appendices ?? [],
      sourceNotes,
    };
  }

  const part = overlay.part;

  for (const overlayDimension of overlay.dimensions) {
    let dimension = dimensions.find((candidate) => candidate.id === overlayDimension.id);
    if (!dimension) {
      // 基礎文件沒有的構面（第三、四部的「應用程式安全」）附加在後
      dimension = {
        id: overlayDimension.id,
        name: overlayDimension.name,
        description: overlayDimension.description ?? '',
        descriptionPart: part,
        items: [],
      };
      dimensions.push(dimension);
    } else if (overlayDimension.description) {
      // 疊加文件對既有構面有自己的說明（用語針對該裝置）時，採用它並標明出處；
      // 沒有說明的文件（如第二部直接引用第一部）則沿用基礎文件的說明
      dimension.description = overlayDimension.description;
      dimension.descriptionPart = part;
    }

    for (const overlayItem of overlayDimension.items) {
      const added = cloneItem(overlayItem, part, basePart);
      const item = dimension.items.find((candidate) => candidate.id === overlayItem.id);

      if (!item) {
        // 基礎文件沒有的分項整個附加
        dimension.items.push(added);
        continue;
      }

      for (const level of [1, 2, 3]) item.levels[level].push(...added.levels[level]);
      item.requirements.push(...added.requirements);
      item.notes.push(...added.notes.map((note) => `（第${toChinese(part)}部）${note}`));

      // 分項名稱採基礎文件的名稱；疊加文件的名稱不同時加註
      if (overlayItem.tableName !== item.tableName || overlayItem.bodyName !== item.bodyName) {
        const names =
          overlayItem.tableName === overlayItem.bodyName
            ? `「${overlayItem.tableName}」`
            : `總表「${overlayItem.tableName}」、內文標題「${overlayItem.bodyName}」`;
        sourceNotes.push({
          target: { type: 'item', id: item.id },
          note: `第${toChinese(part)}部（${overlay.version}）對此分項的名稱為${names}。`,
        });
      }
    }
  }

  sourceNotes.push(...withKeys(overlay.sourceNotes, part, basePart));

  return {
    id: part,
    label: overlay.device,
    subtitle: `${overlay.device}（第一部＋第${toChinese(part)}部）`,
    notice:
      `此檢視為本站的整理：以第一部 ${base.version} 的全部要求為底，` +
      `加上第${toChinese(part)}部 ${overlay.version} 針對${overlay.device}新增的要求（標示「第${toChinese(part)}部」）。` +
      `第${toChinese(part)}部原文所列的參考版本為 ${overlay.citedBase}，與本站採用的第一部版本不同。`,
    basePart,
    documents: [documentInfo(base), documentInfo(overlay)],
    copyright: base.copyright,
    dimensions,
    appendices: base.appendices ?? [],
    sourceNotes,
  };
}

const CHINESE_NUMERALS = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九'];

/** 1 -> 一、2 -> 二（部別只會是個位數） */
export function toChinese(number) {
  return CHINESE_NUMERALS[number] ?? String(number);
}
