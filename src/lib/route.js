// 網址 hash 與畫面狀態的互轉。
// 格式：#/p<檢視>/level/<all|1|2|3>[/<req|item|appendix>/<編號>]
// 例：  #/p1/level/2/req/5.2.3.3          一般要求
//       #/p2/level/2/req/p2:5.5.1.2       網路攝影機檢視中、第二部新增的要求
import { targetExists } from './standard.js';

export const DEFAULT_STATE = Object.freeze({ part: 1, level: 'all', target: null });

const TARGET_TYPES = ['req', 'item', 'appendix'];
const HASH_PATTERN = /^#\/p(\d+)\/level\/(all|[123])(?:\/([a-z]+)\/([A-Za-z0-9.:]+))?\/?$/;

/**
 * 解析 hash。
 * @param {string} hash
 * @param {Record<number, object>} indexes 各檢視的索引（key 為檢視編號）
 *
 * - 空白、格式不符、不存在的檢視：回到預設畫面
 * - 等級合法但目標不存在：保留檢視與等級、關閉面板
 */
export function parseHash(hash, indexes) {
  const match = HASH_PATTERN.exec(hash ?? '');
  if (!match) return { ...DEFAULT_STATE };

  const part = Number(match[1]);
  const index = Object.hasOwn(indexes, part) ? indexes[part] : null;
  if (!index) return { ...DEFAULT_STATE };

  const level = match[2] === 'all' ? 'all' : Number(match[2]);

  let target = null;
  if (match[3] && TARGET_TYPES.includes(match[3])) {
    const candidate = { type: match[3], id: match[4] };
    if (targetExists(index, candidate)) target = candidate;
  }

  return { part, level, target };
}

export function formatHash(state) {
  const base = `#/p${state.part}/level/${state.level}`;
  return state.target ? `${base}/${state.target.type}/${state.target.id}` : base;
}
