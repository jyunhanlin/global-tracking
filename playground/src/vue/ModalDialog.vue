<script setup lang="ts">
defineEmits<{ close: [] }>();
</script>

<template>
  <Teleport to="body">
    <div class="modal-backdrop">
      <div class="modal" role="dialog">
        <p>This dialog is teleported to &lt;body&gt;.</p>
        <button class="btn" data-track="modal-ok" @click="$emit('close')">OK</button>
      </div>
    </div>
  </Teleport>
</template>
