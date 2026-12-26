<template>
  <div class="p-4 bg-surface border border-border-subtle rounded-2xl flex flex-col gap-2">
    <h3 class="text-sm font-bold text-text-primary m-0">Taps, buttons and arrivals</h3>
    <p v-if="notificationLog.length === 0" class="text-xs text-text-tertiary m-0">
      Nothing yet. A tap that opens the app shows up here too.
    </p>
    <div v-for="(entry, index) in notificationLog" :key="index" class="text-xs text-text-secondary">
      <b>{{ entry.kind }}</b> · {{ entry.at }}
      <pre class="m-0 whitespace-pre-wrap break-all">{{ JSON.stringify(entry.event) }}</pre>
    </div>
  </div>
</template>

<script setup lang="ts">
/** The last things done with notifications, for the Notifications and Push pages. */

import { notificationLog } from '@/core/notifications'
</script>
