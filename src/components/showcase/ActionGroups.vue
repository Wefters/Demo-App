<template>
  <div
    v-for="group in groups"
    :key="group.title"
    class="p-4 bg-surface border border-border-subtle rounded-2xl flex flex-col gap-3"
  >
    <div>
      <h3 class="text-sm font-bold text-text-primary m-0">{{ group.title }}</h3>
      <p class="text-xs text-text-tertiary m-0">{{ group.desc }}</p>
    </div>
    <div class="flex flex-wrap gap-2">
      <button
        v-for="action in group.actions"
        :key="action.label"
        class="px-3 py-2 bg-accent-subtle hover:bg-accent/20 text-accent font-bold text-xs rounded-xl transition-colors cursor-pointer"
        @click="emit('perform', action)"
      >
        {{ action.label }}
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
/** Groups of buttons with a title, for the plugin pages. */

import type { ActionGroup, ShowcaseAction } from './actions'

defineProps<{ groups: ActionGroup[] }>()
const emit = defineEmits<{ perform: [action: ShowcaseAction] }>()
</script>
