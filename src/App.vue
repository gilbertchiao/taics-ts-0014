<script setup>
// 主畫面：以「表 1 安全要求等級總表」為操作標的，畫面狀態與網址 hash 同步
import { computed, onBeforeUnmount, onMounted, reactive } from 'vue';
import { Info } from '@lucide/vue';
import part1 from './data/part1.json';
import part2 from './data/part2.json';
import part3 from './data/part3.json';
import part4 from './data/part4.json';
import { buildIndex, countRequired, targetExists } from './lib/standard.js';
import { buildProfile, toChinese } from './lib/profile.js';
import { formatHash, parseHash } from './lib/route.js';
import ProfileSelector from './components/ProfileSelector.vue';
import LevelSelector from './components/LevelSelector.vue';
import SummaryTable from './components/SummaryTable.vue';
import RequirementPanel from './components/RequirementPanel.vue';
import SiteFooter from './components/SiteFooter.vue';

// 檢視：1 = 一般要求（第一部）；2–4 = 各裝置（第一部＋該裝置的那一部）
const profiles = {
  1: buildProfile(part1),
  2: buildProfile(part1, part2),
  3: buildProfile(part1, part3),
  4: buildProfile(part1, part4),
};
const indexes = Object.fromEntries(
  Object.entries(profiles).map(([id, profile]) => [id, buildIndex(profile)]),
);
const profileOptions = Object.values(profiles).map(({ id, label }) => ({ id, label }));

const state = reactive(parseHash(window.location.hash, indexes));

const profile = computed(() => profiles[state.part]);
const index = computed(() => indexes[state.part]);
const totalCount = computed(() => index.value.reqs.size);
const requiredCount = computed(() => countRequired(index.value, state.level));
const documentLine = computed(() =>
  profile.value.documents.map((doc) => `${doc.docId} ${doc.version}`).join(' ＋ '),
);

/** 更新狀態並寫回網址；網址才是唯一的狀態來源，方便分享連結與上一頁 */
function navigate(patch) {
  const next = { part: state.part, level: state.level, target: state.target, ...patch };
  const hash = formatHash(next);
  if (hash === window.location.hash) {
    Object.assign(state, next);
  } else {
    window.location.hash = hash; // 觸發 hashchange，由 syncFromHash 更新畫面
  }
}

/** 切換裝置時保留等級；開啟中的內容若不在新檢視中就關閉面板 */
function selectProfile(part) {
  const target = targetExists(indexes[part], state.target) ? state.target : null;
  navigate({ part, target });
}

function syncFromHash() {
  Object.assign(state, parseHash(window.location.hash, indexes));
}

function onKeydown(event) {
  if (event.key === 'Escape' && state.target) navigate({ target: null });
}

onMounted(() => {
  window.addEventListener('hashchange', syncFromHash);
  window.addEventListener('keydown', onKeydown);
});

onBeforeUnmount(() => {
  window.removeEventListener('hashchange', syncFromHash);
  window.removeEventListener('keydown', onKeydown);
});
</script>

<template>
  <div class="layout" :class="{ 'has-panel': state.target }">
    <main class="main">
      <header class="site-header">
        <p class="doc-id">{{ documentLine }}</p>
        <h1>
          影像監控系統資安標準<span class="part">{{ profile.subtitle }}</span>
        </h1>
        <p class="lead">
          互動式檢視（非官方）。點選總表中的要求編號或分項名稱，查看完整內容；選擇安全等級可標示該等級需符合的全部要求（較高等級須先滿足較低等級）。
        </p>
      </header>

      <div class="controls">
        <ProfileSelector :profiles="profileOptions" :current="state.part" @select="selectProfile" />
        <LevelSelector
          :level="state.level"
          :required-count="requiredCount"
          :total-count="totalCount"
          @select="(level) => navigate({ level })"
        />
      </div>

      <p v-if="profile.notice" class="notice">
        <Info :size="20" aria-hidden="true" />
        <span>{{ profile.notice }}</span>
      </p>

      <SummaryTable
        :data="profile"
        :index="index"
        :level="state.level"
        :target="state.target"
        @open="(target) => navigate({ target })"
      />

      <section class="dimensions" aria-labelledby="dimensions-heading">
        <h2 id="dimensions-heading">安全構面說明</h2>
        <dl>
          <div v-for="dimension in profile.dimensions" :key="dimension.id">
            <dt>
              {{ dimension.name }}
              <span v-if="dimension.descriptionPart !== profile.basePart" class="part-tag">
                第{{ toChinese(dimension.descriptionPart) }}部
              </span>
            </dt>
            <dd>{{ dimension.description }}</dd>
          </div>
        </dl>
      </section>

      <SiteFooter :data="profile" />
    </main>

    <div v-if="state.target" class="panel-slot">
      <RequirementPanel
        :index="index"
        :level="state.level"
        :target="state.target"
        :source-notes="profile.sourceNotes"
        :base-part="profile.basePart"
        @open="(target) => navigate({ target })"
        @close="navigate({ target: null })"
      />
    </div>
  </div>
</template>

<style scoped>
.main {
  max-width: 68rem;
  margin: 0 auto;
  padding: 2rem 1.5rem 3rem;
  transition: margin-right 0.2s ease;
}

/* 桌面：面板固定在右側，主內容讓出空間 */
.has-panel .main {
  margin-right: var(--panel-width);
}

.panel-slot {
  position: fixed;
  inset: 0 0 0 auto;
  width: var(--panel-width);
  z-index: 10;
  box-shadow: -8px 0 24px rgb(0 0 0 / 0.08);
}

.site-header {
  margin-bottom: 1.5rem;
}

.doc-id {
  color: var(--ink-soft);
  font-family: var(--font-mono);
  font-size: 0.9rem;
  letter-spacing: 0.03em;
}

h1 {
  font-family: var(--font-title);
  font-size: clamp(1.6rem, 3.2vw, 2.3rem);
  line-height: 1.3;
}

.part {
  display: block;
  margin-top: 0.15rem;
  color: var(--accent);
  font-size: 0.68em;
}

.lead {
  max-width: 46rem;
  margin-top: 0.7rem;
  color: var(--ink-soft);
}

.controls {
  display: flex;
  flex-direction: column;
  gap: 0.7rem;
  margin-bottom: 1rem;
}

/* 合併檢視的說明：這是本站的整理，不是原文樣貌 */
.notice {
  display: flex;
  gap: 0.5rem;
  margin-bottom: 1rem;
  padding: 0.6rem 0.85rem;
  border-radius: 8px;
  background: var(--note-bg);
  color: var(--note);
  font-size: 0.95rem;
}
.notice svg {
  flex: none;
  margin-top: 0.3rem;
}

.dimensions {
  margin-top: 2rem;
}
.dimensions h2 {
  margin-bottom: 0.6rem;
  font-family: var(--font-title);
  font-size: 1.2rem;
}
.dimensions dl {
  display: grid;
  gap: 0.6rem;
  margin: 0;
}
.dimensions dt {
  font-weight: 700;
}
.part-tag {
  margin-left: 0.3rem;
  padding: 0 0.4em;
  border: 1px solid var(--accent);
  border-radius: 4px;
  color: var(--accent);
  font-size: 0.8rem;
  font-weight: 700;
}
.dimensions dd {
  margin: 0;
  color: var(--ink-soft);
}

/* 窄螢幕：面板全寬覆蓋 */
@media (max-width: 60rem) {
  .has-panel .main {
    margin-right: auto;
  }
  .panel-slot {
    width: 100%;
  }
  .main {
    padding: 1.25rem 1rem 2.5rem;
  }
}
</style>
