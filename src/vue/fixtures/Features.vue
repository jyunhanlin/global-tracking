<script setup>
import { ref, shallowRef } from 'vue'
import { count } from './store'
import MultiRoot from './MultiRoot.vue'
import Modal from './Modal.vue'
import Cached from './Cached.vue'
import Other from './Other.vue'
import AsyncPanel from './AsyncPanel.vue'
import Unnamed from './Unnamed.vue'

const items = ref([1, 2, 3])
const view = shallowRef(Cached)
</script>

<template>
  <div>
    <span id="count">{{ count }}</span>
    <button id="bump" @click="count++">+</button>
    <button id="switch-view" @click="view = view === Cached ? Other : Cached">switch</button>
    <MultiRoot />
    <Modal />
    <KeepAlive><component :is="view" /></KeepAlive>
    <KeepAlive
      ><Unnamed><button id="kept-unnamed">Kept</button></Unnamed></KeepAlive
    >
    <Suspense>
      <AsyncPanel />
      <template #fallback>
        <div class="fallback">
          <span>{{ count }}</span>
          <button id="fallback" data-track="fallback">Loading</button>
        </div>
      </template>
    </Suspense>
    <TransitionGroup tag="ul" id="group">
      <li v-for="item in items" :key="item">
        <span>{{ item }} {{ count }}</span>
        <button class="item" data-track="item">Pick</button>
      </li>
    </TransitionGroup>
  </div>
</template>
