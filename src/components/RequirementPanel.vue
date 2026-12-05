<script setup>
// 詳情面板：顯示單一要求、整個分項或附錄的完整內容
import { computed, nextTick, ref, watch } from 'vue';
import { X, Info, Link2, ChevronRight } from '@lucide/vue';
import { isReqRequired, notesFor } from '../lib/standard.js';
import { toChinese } from '../lib/profile.js';

const props = defineProps({
  index: { type: Object, required: true },
  level: { type: [String, Number], required: true },
  target: { type: Object, required: true },
  sourceNotes: { type: Array, default: () => [] },
  basePart: { type: Number, default: 1 },
});

const emit = defineEmits(['open', 'close']);

const headingRef = ref(null);
const bodyRef = ref(null);

/** 把目標整理成畫面需要的資料；找不到時回傳 null（上層已過濾，這裡是最後防線） */
const view = computed(() => {
  const { type, id } = props.target;

  if (type === 'appendix') {
    const appendix = props.index.appendices.get(id);
    return appendix ? { kind: 'appendix', appendix } : null;
  }

  if (type === 'item') {
    const entry = props.index.items.get(id);
    if (!entry) return null;
    return {
      kind: 'item',
      item: entry.item,
      dimension: entry.dimension,
      main: null,
      others: entry.item.requirements,
    };
  }

  const entry = props.index.reqs.get(id);
  if (!entry) return null;
  return {
    kind: 'req',
    item: entry.item,
    dimension: entry.dimension,
    main: entry.req,
    others: entry.item.requirements.filter((req) => req.key !== id),
  };
});

const heading = computed(() => {
  if (!view.value) return '';
  if (view.value.kind === 'appendix') return `附錄 ${view.value.appendix.id}`;
  if (view.value.kind === 'item') return view.value.item.id;
  return view.value.main.id;
});

const itemNotes = computed(() =>
  view.value?.item ? notesFor(props.sourceNotes, 'item', view.value.item.id) : [],
);

function levelsOf(reqKey) {
  return props.index.reqs.get(reqKey)?.levels ?? [];
}

function isDimmed(reqKey) {
  return !isReqRequired(props.index, reqKey, props.level);
}

function reqNotes(reqKey) {
  return notesFor(props.sourceNotes, 'req', reqKey);
}

/** 來自疊加文件（如第二部）的要求標示出處；基礎文件的要求不標 */
function partLabel(req) {
  return req.part === props.basePart ? '' : `第${toChinese(req.part)}部`;
}

/** 引用對象的顯示名稱與展開後的內容 */
function describeRef(refTarget) {
  if (refTarget.type === 'appendix') {
    const appendix = props.index.appendices.get(refTarget.id);
    return {
      label: `附錄 ${appendix.id}（${appendix.kind}）${appendix.title}`,
      blocks: [{ id: null, text: appendix.text }],
    };
  }
  if (refTarget.type === 'item') {
    const { item } = props.index.items.get(refTarget.id);
    return {
      label: `${item.id} ${item.bodyName}（整個分項）`,
      blocks: item.requirements.map((req) => ({ id: req.id, text: req.text })),
    };
  }
  const { req } = props.index.reqs.get(refTarget.id);
  return { label: req.id, blocks: [{ id: null, text: req.text }] };
}

// 換目標時把內容捲回頂端（面板元件會被重複使用，否則新條文可能從中段開始顯示），
// 並把焦點移到標題，方便鍵盤與螢幕閱讀器使用者接續閱讀
watch(
  () => `${props.target.type}:${props.target.id}`,
  async () => {
    await nextTick();
    if (bodyRef.value) bodyRef.value.scrollTop = 0;
    headingRef.value?.focus();
  },
  { immediate: true },
);
</script>

<template>
  <aside class="panel" aria-labelledby="panel-heading">
    <header class="panel-header">
      <div>
        <p v-if="view?.item" class="breadcrumb">
          {{ view.dimension.name }}
          <ChevronRight :size="16" aria-hidden="true" />
          <button
            v-if="view.kind === 'req'"
            type="button"
            class="crumb-button"
            @click="emit('open', { type: 'item', id: view.item.id })"
          >
            {{ view.item.id }} {{ view.item.tableName }}
          </button>
          <span v-else>{{ view.item.tableName }}</span>
        </p>
        <p v-else-if="view" class="breadcrumb">附錄（{{ view.appendix.kind }}）</p>
        <h2 id="panel-heading" ref="headingRef" tabindex="-1" class="panel-title">
          {{ heading }}
          <span v-if="view?.kind === 'req' && partLabel(view.main)" class="part-tag">
            {{ partLabel(view.main) }}
          </span>
          <template v-if="view?.kind === 'req'">
            <span
              v-for="lv in levelsOf(view.main.key)"
              :key="lv"
              class="level-tag"
              :data-level="lv"
            >
              {{ lv }} 級
            </span>
          </template>
        </h2>
      </div>
      <button type="button" class="close" aria-label="關閉詳情面板" @click="emit('close')">
        <X :size="22" aria-hidden="true" />
      </button>
    </header>

    <div v-if="view" ref="bodyRef" class="panel-body">
      <!-- 附錄 -->
      <template v-if="view.kind === 'appendix'">
        <h3 class="section-title">{{ view.appendix.title }}</h3>
        <p class="text">{{ view.appendix.text }}</p>
      </template>

      <template v-else>
        <!-- 分項名稱在總表與內文不一致等註記 -->
        <p v-if="view.item.bodyName !== view.item.tableName" class="body-name">
          內文標題：{{ view.item.bodyName }}
        </p>
        <p v-for="note in itemNotes" :key="note" class="source-note">
          <Info :size="18" aria-hidden="true" />
          <span><strong>原文註記</strong>　{{ note }}</span>
        </p>

        <!-- 被選取的那一條要求 -->
        <section v-if="view.main" class="main-req" :class="{ dimmed: isDimmed(view.main.key) }">
          <p v-if="view.main.missingInBody" class="missing">（原文內文沒有這一條的內容）</p>
          <p v-else class="text main-text">{{ view.main.text }}</p>
          <p v-if="isDimmed(view.main.key)" class="hint">
            此條屬於較高等級，不在目前選定的 {{ level }} 級範圍內。
          </p>
          <p v-for="note in reqNotes(view.main.key)" :key="note" class="source-note">
            <Info :size="18" aria-hidden="true" />
            <span><strong>原文註記</strong>　{{ note }}</span>
          </p>

          <div v-if="view.main.refs.length" class="refs">
            <h3 class="section-title">
              <Link2 :size="18" aria-hidden="true" />
              引用的內容
            </h3>
            <details v-for="refTarget in view.main.refs" :key="`${refTarget.type}:${refTarget.id}`">
              <summary>{{ describeRef(refTarget).label }}</summary>
              <div class="ref-body">
                <p
                  v-for="block in describeRef(refTarget).blocks"
                  :key="block.id ?? 'text'"
                  class="text"
                >
                  <span v-if="block.id" class="req-id">{{ block.id }}</span>
                  {{ block.text }}
                </p>
                <button type="button" class="go" @click="emit('open', refTarget)">
                  前往此內容
                  <ChevronRight :size="16" aria-hidden="true" />
                </button>
              </div>
            </details>
          </div>
        </section>

        <!-- 同分項的要求 -->
        <section v-if="view.others.length">
          <h3 class="section-title">
            {{ view.main ? '同分項的其他要求' : '此分項的全部要求' }}
          </h3>
          <ul class="req-items">
            <li v-for="req in view.others" :key="req.key" :class="{ dimmed: isDimmed(req.key) }">
              <button
                type="button"
                class="req-item"
                @click="emit('open', { type: 'req', id: req.key })"
              >
                <span class="req-item-head">
                  <span class="req-id">{{ req.id }}</span>
                  <span v-if="partLabel(req)" class="part-tag">{{ partLabel(req) }}</span>
                  <span
                    v-for="lv in levelsOf(req.key)"
                    :key="lv"
                    class="level-tag"
                    :data-level="lv"
                  >
                    {{ lv }} 級
                  </span>
                </span>
                <span v-if="req.missingInBody" class="missing">（原文內文沒有這一條的內容）</span>
                <span v-else class="text">{{ req.text }}</span>
              </button>
            </li>
          </ul>
        </section>

        <!-- 備考 -->
        <section v-if="view.item.notes.length">
          <h3 class="section-title">備考</h3>
          <p v-for="note in view.item.notes" :key="note" class="text remark">{{ note }}</p>
        </section>
      </template>
    </div>
  </aside>
</template>

<style scoped>
.panel {
  display: flex;
  flex-direction: column;
  height: 100%;
  background: var(--surface);
  border-left: 1px solid var(--line);
}

.panel-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1rem;
  padding: 1rem 1.25rem 0.85rem;
  border-bottom: 1px solid var(--line);
  background: var(--surface-alt);
}

.breadcrumb {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.2rem;
  color: var(--ink-soft);
  font-size: 0.9rem;
}

.crumb-button {
  padding: 0;
  border: 0;
  background: none;
  color: var(--accent);
  text-decoration: underline;
  text-underline-offset: 0.2em;
}

.panel-title {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
  font-family: var(--font-mono);
  font-size: 1.6rem;
  line-height: 1.4;
}
.panel-title:focus {
  outline: none;
}

.close {
  flex: none;
  display: grid;
  place-items: center;
  width: 2.4rem;
  height: 2.4rem;
  border: 1px solid var(--line);
  border-radius: 8px;
  background: var(--surface);
}
.close:hover {
  border-color: var(--ink-soft);
}

.panel-body {
  flex: 1;
  overflow-y: auto;
  padding: 1.1rem 1.25rem 2rem;
  display: flex;
  flex-direction: column;
  gap: 1.1rem;
}

.text {
  white-space: pre-line; /* 保留原文的段落與條列換行 */
  overflow-wrap: anywhere;
}

.main-text {
  font-size: 1.1rem;
  line-height: 1.85;
}

.main-req {
  display: flex;
  flex-direction: column;
  gap: 0.8rem;
}

.missing {
  color: var(--ink-soft);
  font-style: italic;
}

.body-name {
  color: var(--ink-soft);
}

.hint {
  color: var(--ink-soft);
  font-size: 0.92rem;
}

.source-note {
  display: flex;
  gap: 0.5rem;
  padding: 0.55rem 0.75rem;
  border-radius: 8px;
  background: var(--note-bg);
  color: var(--note);
  font-size: 0.92rem;
}
.source-note svg {
  flex: none;
  margin-top: 0.3rem;
}

.section-title {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  margin-bottom: 0.5rem;
  font-family: var(--font-title);
  font-size: 1.05rem;
}

details {
  border: 1px solid var(--line);
  border-radius: 8px;
  background: var(--bg);
}
details + details {
  margin-top: 0.5rem;
}
summary {
  padding: 0.5rem 0.8rem;
  cursor: pointer;
  font-weight: 600;
}
.ref-body {
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
  padding: 0.2rem 0.8rem 0.8rem;
  font-size: 0.97rem;
}

.go {
  align-self: flex-start;
  display: inline-flex;
  align-items: center;
  gap: 0.15rem;
  padding: 0.2rem 0.6rem;
  border: 1px solid var(--line);
  border-radius: 6px;
  background: var(--surface);
  color: var(--accent);
  font-size: 0.92rem;
}

.req-id {
  font-family: var(--font-mono);
  font-weight: 700;
}

.part-tag {
  padding: 0 0.4em;
  border: 1px solid var(--accent);
  border-radius: 4px;
  color: var(--accent);
  font-family: var(--font-body);
  font-size: 0.8rem;
  font-weight: 700;
  line-height: 1.6;
}

.req-items {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

.req-item {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
  width: 100%;
  padding: 0.6rem 0.8rem;
  border: 1px solid var(--line);
  border-radius: 8px;
  background: var(--bg);
  text-align: left;
  font-size: 0.97rem;
}
.req-item:hover {
  border-color: var(--accent);
}

.req-item-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.4rem;
}

.dimmed .req-item .text,
.dimmed .req-item .req-id {
  opacity: 0.55;
}

.remark {
  padding-left: 0.8rem;
  border-left: 3px solid var(--line);
  color: var(--ink-soft);
  font-size: 0.97rem;
}
</style>
