<script setup>
import { ref } from 'vue'

const count = ref(0)
function buy() {}
</script>

<template>
  <section>
    <span id="count">{{ count }}</span>
    <button id="bump" @click="count++">+</button>
    <button id="buy" data-track="buy" @click="buy">Buy</button>
    <a id="home" href="#home" data-track="home">Home</a>
  </section>
</template>
