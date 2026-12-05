<script setup>
// 安全等級切換：等級是累進的，選 2 級代表需同時符合 1 級與 2 級的要求
import { computed } from 'vue';
import { LEVELS } from '../lib/standard.js';

const props = defineProps({
  level: { type: [String, Number], required: true },
  requiredCount: { type: Number, required: true },
  totalCount: { type: Number, required: true },
});

const emit = defineEmits(['select']);

const options = [
  { value: 'all', label: '全部' },
  ...LEVELS.map((level) => ({ value: level, label: `${level} 級` })),
];

const summary = computed(() => {
  if (props.level === 'all') return `共 ${props.totalCount} 條要求`;
  const scope = LEVELS.filter((level) => level <= props.level)
    .map((level) => `${level} 級`)
    .join('＋');
  return `需符合 ${props.requiredCount} 條（${scope}）`;
});
</script>

<template>
  <div class="level-selector">
    <div class="group" role="group" aria-label="選擇安全等級">
      <span class="group-label">安全等級</span>
      <button
        v-for="option in options"
        :key="option.value"
        type="button"
        class="option"
        :data-level="option.value"
        :aria-pressed="level === option.value"
        @click="emit('select', option.value)"
      >
        {{ option.label }}
      </button>
    </div>
    <p class="summary" aria-live="polite">{{ summary }}</p>
  </div>
</template>

<style scoped>
.level-selector {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem 1.25rem;
}

.group {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.4rem;
}

.group-label {
  margin-right: 0.35rem;
  font-weight: 700;
}

.option {
  min-width: 4.2rem;
  padding: 0.35rem 0.9rem;
  border: 1.5px solid var(--line);
  border-radius: 999px;
  background: var(--surface);
  font-weight: 600;
}

.option:hover {
  border-color: var(--ink-soft);
}

.option[aria-pressed='true'] {
  border-color: var(--accent);
  background: var(--accent);
  color: var(--surface);
}
.option[data-level='1'][aria-pressed='true'] {
  border-color: var(--l1);
  background: var(--l1);
}
.option[data-level='2'][aria-pressed='true'] {
  border-color: var(--l2);
  background: var(--l2);
}
.option[data-level='3'][aria-pressed='true'] {
  border-color: var(--l3);
  background: var(--l3);
}

.summary {
  color: var(--ink-soft);
  font-variant-numeric: tabular-nums;
}
</style>
