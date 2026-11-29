<script setup>
import { count } from './store'
</script>

<template>
  <span>{{ count }}</span>
  <button id="multi-a">A</button>
  <button id="multi-b" data-track="multi-b">B</button>
</template>
