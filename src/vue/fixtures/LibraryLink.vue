<script>
// Stands for a component from a library, such as a router link.
export default {
  name: 'RouterLink',
  props: { to: { type: String, required: true } },
}
</script>

<template>
  <a id="router-link" :href="to"><slot /></a>
</template>
