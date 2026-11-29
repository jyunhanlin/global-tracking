<script setup>
import { count } from './store'
</script>

<template>
  <Teleport to="body">
    <div class="modal">
      <span>{{ count }}</span>
      <button id="modal-ok" data-track="modal-ok">OK</button>
    </div>
  </Teleport>
  <div class="modal-host">
    <span>{{ count }}</span>
    <Teleport to="body" disabled>
      <div class="inline-modal">
        <span>{{ count }}</span>
        <button id="inline-ok" data-track="inline-ok">Inline</button>
      </div>
    </Teleport>
    <!-- Placed by position: the disabled Teleport takes its anchors and its children. -->
    <button id="after-inline" data-track="after-inline">After</button>
  </div>
</template>
