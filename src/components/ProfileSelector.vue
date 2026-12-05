<script setup>
// 裝置選擇：「一般要求」只看第一部；其他裝置為第一部加上該裝置專屬的要求
defineProps({
  profiles: { type: Array, required: true }, // [{ id, label }]
  current: { type: Number, required: true },
});

const emit = defineEmits(['select']);
</script>

<template>
  <div class="profile-selector" role="group" aria-label="選擇裝置類型">
    <span class="group-label">裝置類型</span>
    <button
      v-for="profile in profiles"
      :key="profile.id"
      type="button"
      class="option"
      :aria-pressed="current === profile.id"
      @click="emit('select', profile.id)"
    >
      {{ profile.label }}
    </button>
  </div>
</template>

<style scoped>
.profile-selector {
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
  padding: 0.35rem 1rem;
  border: 1.5px solid var(--line);
  border-radius: 8px;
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
</style>
