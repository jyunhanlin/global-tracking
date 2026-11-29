<script setup lang="ts">
import { ref } from "vue";

defineProps<{ rows: number }>();
// Changes on each pick, so the list re-renders and its static buttons lose `el`.
const picked = ref<number | null>(null);
</script>

<template>
  <div>
    <p class="muted">Picked: {{ picked ?? "none" }}</p>
    <ol class="big-list">
      <li v-for="i in rows" :key="i">
        <span>#{{ i }}</span>
        <button class="row-btn" data-track="row" @click="picked = i">Pick</button>
      </li>
    </ol>
  </div>
</template>
