<script setup>
import { ref } from 'vue'

const count = ref(0)
// Hard-coded markup: the v-html case, with no user input.
const html = '<p><a id="injected" href="#injected">injected</a></p>'
</script>

<template>
  <article>
    <span id="count">{{ count }}</span>
    <button id="bump" @click="count++">+</button>
    <p id="wrap-bare"><button>bare</button></p>
    <div id="rich" v-html="html"></div>
    <!-- More than 20 static elements in a row: the compiler makes one static vnode of them. -->
    <a class="static" href="#s1">s1</a>
    <a class="static" href="#s2">s2</a>
    <a class="static" href="#s3">s3</a>
    <a class="static" href="#s4">s4</a>
    <a class="static" href="#s5">s5</a>
    <a class="static" href="#s6">s6</a>
    <a class="static" href="#s7">s7</a>
    <a class="static" href="#s8">s8</a>
    <a class="static" href="#s9">s9</a>
    <a class="static" href="#s10">s10</a>
    <a class="static" href="#s11">s11</a>
    <a class="static" href="#s12">s12</a>
    <a class="static" href="#s13">s13</a>
    <a class="static" href="#s14">s14</a>
    <a class="static" href="#s15">s15</a>
    <a class="static" href="#s16">s16</a>
    <a class="static" href="#s17">s17</a>
    <a class="static" href="#s18">s18</a>
    <a class="static" href="#s19">s19</a>
    <a class="static" href="#s20">s20</a>
    <a class="static" href="#s21">s21</a>
    <a class="static" href="#s22">s22</a>
    <a class="static" href="#s23">s23</a>
    <a class="static" href="#s24">s24</a>
    <button id="after-static" data-track="after" @click="count--">after</button>
    <ul id="list">
      <li id="dynamic-item" :data-count="count">dynamic</li>
      <li><button id="static-item" data-track="static-item">static</button></li>
    </ul>
  </article>
</template>
