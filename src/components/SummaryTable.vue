<script setup>
// 表 1 安全要求等級總表：安全構面 × 安全要求分項 × 1/2/3 級
// 每個要求編號與分項名稱都是按鈕，點選後由上層開啟詳情面板
import { LEVELS, isLevelActive } from '../lib/standard.js';
import { toChinese } from '../lib/profile.js';

const props = defineProps({
  // data 為 buildProfile 產生的檢視；等級欄位中存的是要求的 key
  data: { type: Object, required: true },
  index: { type: Object, required: true },
  level: { type: [String, Number], required: true },
  target: { type: Object, default: null },
});

const emit = defineEmits(['open']);

function isSelected(type, id) {
  return props.target?.type === type && props.target?.id === id;
}

/** 分項被選取，或其下任一要求被選取時，整列標示 */
function isRowCurrent(item) {
  if (isSelected('item', item.id)) return true;
  if (props.target?.type !== 'req') return false;
  return props.index.reqs.get(props.target.id)?.item.id === item.id;
}

function reqOf(key) {
  return props.index.reqs.get(key).req;
}

/** 來自疊加文件（如第二部）的要求需要標示出處，因為編號可能與第一部相同 */
function partLabel(key) {
  const { part } = reqOf(key);
  return part === props.data.basePart ? '' : `第${toChinese(part)}部`;
}
</script>

<template>
  <div class="table-scroll" tabindex="0" role="region" aria-label="安全要求等級總表（可橫向捲動）">
    <table class="summary-table">
      <caption>
        表 1 安全要求等級總表
      </caption>
      <thead>
        <tr>
          <th scope="col" rowspan="2" class="col-dimension">安全構面</th>
          <th scope="col" rowspan="2" class="col-item">安全要求分項</th>
          <th scope="colgroup" :colspan="LEVELS.length">安全等級</th>
        </tr>
        <tr>
          <th
            v-for="lv in LEVELS"
            :key="lv"
            scope="col"
            class="col-level"
            :class="{ inactive: !isLevelActive(lv, level) }"
          >
            <span class="level-tag" :data-level="lv">{{ lv }} 級</span>
          </th>
        </tr>
      </thead>
      <tbody v-for="dimension in data.dimensions" :key="dimension.id">
        <tr
          v-for="(item, itemIndex) in dimension.items"
          :key="item.id"
          :class="{ current: isRowCurrent(item) }"
        >
          <th
            v-if="itemIndex === 0"
            scope="rowgroup"
            :rowspan="dimension.items.length"
            class="dimension"
          >
            {{ dimension.name }}
          </th>
          <th scope="row" class="item">
            <button
              type="button"
              class="item-button"
              :aria-current="isSelected('item', item.id) ? 'true' : undefined"
              @click="emit('open', { type: 'item', id: item.id })"
            >
              <span class="item-id">{{ item.id }}</span>
              <span>{{ item.tableName }}</span>
            </button>
          </th>
          <td
            v-for="lv in LEVELS"
            :key="lv"
            class="cell"
            :class="{ inactive: !isLevelActive(lv, level) }"
            :data-level="lv"
          >
            <ul v-if="item.levels[lv].length" class="req-list">
              <li v-for="reqKey in item.levels[lv]" :key="reqKey">
                <button
                  type="button"
                  class="req-button"
                  :aria-current="isSelected('req', reqKey) ? 'true' : undefined"
                  :aria-label="`${partLabel(reqKey)} ${reqOf(reqKey).id}（${lv} 級），查看完整內容`"
                  @click="emit('open', { type: 'req', id: reqKey })"
                >
                  {{ reqOf(reqKey).id }}
                  <span v-if="partLabel(reqKey)" class="part-tag">{{ partLabel(reqKey) }}</span>
                </button>
              </li>
            </ul>
            <span v-else class="empty" aria-label="無">-</span>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<style scoped>
.table-scroll {
  overflow-x: auto;
  border: 1px solid var(--line);
  border-radius: 10px;
  background: var(--surface);
}

.summary-table {
  width: 100%;
  min-width: 38rem;
  border-collapse: collapse;
}

caption {
  padding: 0.7rem 1rem;
  border-bottom: 1px solid var(--line);
  font-family: var(--font-title);
  font-size: 1.1rem;
  font-weight: 700;
  text-align: left;
}

th,
td {
  padding: 0.55rem 0.8rem;
  border-bottom: 1px solid var(--line);
  border-right: 1px solid var(--line);
  vertical-align: middle;
  text-align: left;
}
th:last-child,
td:last-child {
  border-right: 0;
}
tbody:last-child tr:last-child > * {
  border-bottom: 0;
}

thead th {
  background: var(--surface-alt);
  font-size: 0.95rem;
  text-align: center;
}

.col-dimension {
  width: 7.5rem;
}
.col-level {
  width: 7.2rem;
}

.dimension {
  background: var(--surface-alt);
  font-family: var(--font-title);
  font-size: 1.05rem;
  vertical-align: top;
}

.item {
  font-weight: 500;
}

.item-button {
  display: flex;
  gap: 0.6rem;
  width: 100%;
  padding: 0.2rem 0.3rem;
  border: 0;
  border-radius: 6px;
  background: none;
  text-align: left;
}
.item-button:hover,
.item-button[aria-current='true'] {
  background: var(--accent-soft);
}

.item-id {
  flex: none;
  color: var(--ink-soft);
  font-family: var(--font-mono);
  font-size: 0.9rem;
  line-height: 1.9;
}

tr.current > .item,
tr.current > .cell {
  background: color-mix(in srgb, var(--accent-soft) 45%, transparent);
}

.req-list {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.3rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

.req-button {
  padding: 0.1rem 0.6rem;
  border: 1.5px solid transparent;
  border-radius: 6px;
  font-family: var(--font-mono);
  font-size: 0.95rem;
  font-weight: 600;
}
.cell[data-level='1'] .req-button {
  color: var(--l1);
  background: var(--l1-bg);
}
.cell[data-level='2'] .req-button {
  color: var(--l2);
  background: var(--l2-bg);
}
.cell[data-level='3'] .req-button {
  color: var(--l3);
  background: var(--l3-bg);
}
.req-button:hover {
  border-color: currentColor;
}
.req-button[aria-current='true'] {
  border-color: currentColor;
  box-shadow:
    0 0 0 2px var(--surface),
    0 0 0 4px currentColor;
}

.part-tag {
  margin-left: 0.3rem;
  padding: 0 0.35em;
  border: 1px solid currentColor;
  border-radius: 4px;
  font-family: var(--font-body);
  font-size: 0.72rem;
  font-weight: 700;
  vertical-align: 0.1em;
}

.empty {
  color: var(--ink-soft);
}

/* 高於選定等級的欄位淡化（仍可點選查看） */
.cell.inactive .req-button,
.cell.inactive .empty,
.col-level.inactive .level-tag {
  opacity: 0.38;
}
.cell.inactive .req-button:hover,
.cell.inactive .req-button:focus-visible,
.cell.inactive .req-button[aria-current='true'] {
  opacity: 1;
}
</style>
