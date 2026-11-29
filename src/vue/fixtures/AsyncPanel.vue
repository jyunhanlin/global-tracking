<script setup>
import { count, waitForGate } from './store'

await waitForGate()
</script>

<template>
  <div class="async-panel">
    <span>{{ count }}</span>
    <button id="resolved" data-track="resolved">Resolved</button>
  </div>
</template>
