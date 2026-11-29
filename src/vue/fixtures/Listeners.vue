<script setup>
import { ref } from 'vue'

const count = ref(0)
const armed = ref(true)
function noop() {}
</script>

<template>
  <div>
    <span id="count">{{ count }}</span>
    <button id="bump" @click="count++">+</button>
    <div id="plain-click" data-track="card" @click="noop">card</div>
    <div id="once" @click.once="noop">once</div>
    <div id="capture" @click.capture="noop">capture</div>
    <div id="passive" @click.passive="noop">passive</div>
    <div id="mousedown" @mousedown="noop">mousedown</div>
    <div id="pointerup" @pointerup="noop">pointerup</div>
    <div id="touch" @touchstart="noop">touch</div>
    <!-- Vue writes this as on:pointerDown, an event named pointerDown: not a click. -->
    <div id="pointer-down-camel" v-on="{ pointerDown: noop }">camel</div>
    <div id="keydown-only" @keydown="noop">keydown</div>
    <div id="parent" @click="noop"><span id="child">child</span></div>
    <div id="no-listener">none</div>
    <button id="disarm" @click="armed = false">disarm</button>
    <div id="removable" v-on="armed ? { click: noop } : {}">removable</div>
  </div>
</template>
