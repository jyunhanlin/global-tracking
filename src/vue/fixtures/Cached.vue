<script setup>
import { count } from './store'
</script>

<template>
  <section>
    <span>{{ count }}</span>
    <button id="cached" data-track="cached">Cached</button>
  </section>
</template>
