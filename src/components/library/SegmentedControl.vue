<script setup lang="ts">
export interface SegmentedOption {
  value: string
  label: string
}

interface Props {
  options: readonly SegmentedOption[]
  modelValue: string
  ariaLabelledby?: string
}

defineProps<Props>()

const emit = defineEmits<{
  'update:modelValue': [value: string]
}>()
</script>

<template>
  <div
    role="group"
    :aria-labelledby="ariaLabelledby"
    class="inline-flex w-full sm:w-auto items-center gap-1 rounded-[11px] border border-[var(--border-subtle)] bg-[var(--surface-muted)] p-1"
  >
    <button
      v-for="option in options"
      :key="option.value"
      type="button"
      :aria-pressed="modelValue === option.value"
      class="flex-1 sm:flex-none rounded-lg px-3 py-1.5 text-xs sm:text-sm font-semibold cursor-pointer transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
      :class="
        modelValue === option.value
          ? 'bg-[var(--accent)] text-white shadow-xs'
          : 'bg-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
      "
      @click="emit('update:modelValue', option.value)"
    >
      {{ option.label }}
    </button>
  </div>
</template>
