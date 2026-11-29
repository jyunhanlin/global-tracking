<script setup>
import { ref } from 'vue'
import Late from './Late.vue'

const count = ref(0)
const show = ref(false)
</script>

<template>
  <div id="toggle-root">
    <span id="count">{{ count }}</span>
    <button id="bump" @click="count++">+</button>
    <button id="toggle" @click="show = !show">toggle</button>
    <Late v-if="show" />
    <p v-if="show" id="inline-late" role="button">Inline</p>
  </div>
</template>
