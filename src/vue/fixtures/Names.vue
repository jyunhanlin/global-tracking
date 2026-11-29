<script setup>
import { ref } from 'vue'
import Card from './Card.vue'
import MyButton from './MyButton.vue'
import Unnamed from './Unnamed.vue'
import LibraryLink from './LibraryLink.vue'
import { WithDisplayName, PlainLabel } from './functional'

const count = ref(0)
function buy() {}
</script>

<template>
  <main>
    <span id="count">{{ count }}</span>
    <button id="bump" @click="count++">+</button>
    <Card><button id="in-card" data-track="slot">In card</button></Card>
    <MyButton id="my-button" data-track="buy" @click="buy">Buy</MyButton>
    <Unnamed><button id="in-unnamed">In unnamed</button></Unnamed>
    <Transition><button id="in-transition">In transition</button></Transition>
    <LibraryLink to="#home">Home</LibraryLink>
    <WithDisplayName id="display-name" role="button">Fancy</WithDisplayName>
    <PlainLabel id="plain-label" role="button">Plain</PlainLabel>
  </main>
</template>
