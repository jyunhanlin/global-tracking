<script setup lang="ts">
import { nextTick, onMounted, onUnmounted, ref, shallowRef } from 'vue'
import { init } from 'global-tracking/vue'
import type { TrackEvent } from 'global-tracking/vue'
import Card from './Card.vue'
import MyButton from './MyButton.vue'
import ModalDialog from './ModalDialog.vue'
import BigList from './BigList.vue'

// ─── Event log ───────────────────────────────────────────

type Category = 'pointer' | 'form' | 'ambient'

interface LogEntry {
  readonly id: number
  readonly time: string
  readonly eventType: string
  readonly category: Category
  readonly targetTag: string
  readonly componentName: string | null
  readonly props: string
  /** Milliseconds from the DOM event to the callback, or null when scheduled. */
  readonly lookupMs: number | null
}

const POINTER_EVENTS = new Set(['click', 'touchstart', 'touchend'])
const FORM_EVENTS = new Set(['input', 'change', 'focus', 'blur', 'submit'])
const TRACKED_EVENTS = ['click', 'change', 'input', 'focus', 'blur', 'scroll', 'keydown']

function getCategory(eventType: string): Category {
  if (POINTER_EVENTS.has(eventType)) return 'pointer'
  if (FORM_EVENTS.has(eventType)) return 'form'
  return 'ambient'
}

// null and {} are different answers: show them as they are.
function formatProps(props: TrackEvent['targetProps']): string {
  if (props === null) return 'null'
  return JSON.stringify(props, (_key, value) => (typeof value === 'function' ? 'ƒ' : value))
}

const entries = shallowRef<LogEntry[]>([])
const lastLookupMs = ref<number | null>(null)
let nextId = 0

// A capture listener on window runs before the tracker's capture listener on
// document, so (callback time - this stamp) is the cost of one lookup.
const eventStart = new WeakMap<Event, number>()
const stamp = (event: Event) => eventStart.set(event, performance.now())

let tracker: ReturnType<typeof init> | null = null

onMounted(() => {
  for (const type of TRACKED_EVENTS) window.addEventListener(type, stamp, true)
  tracker = init({ ignoreSelectors: ['[data-log-panel]', '[data-controls]'] })

  for (const eventType of TRACKED_EVENTS) {
    const scheduled = eventType === 'scroll'
    tracker.on(
      eventType,
      (event) => {
        const start = eventStart.get(event.nativeEvent)
        const lookupMs = scheduled || start === undefined ? null : performance.now() - start
        if (lookupMs !== null) lastLookupMs.value = lookupMs
        entries.value = [
          ...entries.value,
          {
            id: nextId++,
            time: new Date().toLocaleTimeString('en-GB', { hour12: false }),
            eventType,
            category: getCategory(eventType),
            targetTag: event.targetElement.tagName.toLowerCase(),
            componentName: event.componentName,
            props: formatProps(event.targetProps),
            lookupMs,
          },
        ]
        void scrollLog()
      },
      scheduled ? { throttle: 200 } : undefined,
    )
  }
})

onUnmounted(() => {
  tracker?.destroy()
  for (const type of TRACKED_EVENTS) window.removeEventListener(type, stamp, true)
})

const logPanel = ref<HTMLElement | null>(null)
async function scrollLog() {
  await nextTick()
  if (logPanel.value) logPanel.value.scrollTop = logPanel.value.scrollHeight
}

// ─── Demo state ──────────────────────────────────────────

// Static, hard-coded markup (no user input) for the v-html demo.
const richText = 'v-html + <strong>@click</strong>'
const renders = ref(0)
const text = ref('')
const plan = ref('a')
const showModal = ref(false)
const rowCount = ref(0)
const rowOptions = [0, 1000, 10000]

function noop() {}
</script>

<template>
  <div class="root">
    <header class="header">
      <h1>global-tracking</h1>
      <span class="subtitle">playground · Vue</span>
      <a class="nav" href="./index.html">React page →</a>
    </header>

    <div class="grid">
      <div class="column">
        <section class="section">
          <h2>Pointer <span class="pill pointer">pointer</span></h2>
          <p class="muted">
            Re-render count: <span id="render-count">{{ renders }}</span>
            <button class="ghost" data-controls @click="renders++">Re-render</button>
          </p>
          <div class="controls">
            <button class="btn" data-track="primary-btn" @click="noop">Button</button>
            <a href="#link" class="link" data-track="nav-link">Anchor link</a>
            <div role="button" tabindex="0" class="outline" data-track="role-button">
              role="button"
            </div>
            <div class="dashed" data-track="handler-div" @click="noop">div + @click</div>
            <!-- Inner markup has no vnode. Click the bold text: the log shows
                 the <div> that has the listener, with this component's name. -->
            <div class="dashed" data-track="html-div" @click="noop" v-html="richText"></div>
            <Card>
              <button class="btn" data-track="in-card">In &lt;Card&gt;</button>
            </Card>
            <MyButton data-track="my-button" @click="noop">&lt;MyButton&gt;</MyButton>
            <button class="btn" data-track="open-modal" @click="showModal = true">
              Open modal
            </button>
          </div>
          <ModalDialog v-if="showModal" @close="showModal = false" />
        </section>

        <section class="section">
          <h2>Form <span class="pill form">form</span></h2>
          <div class="fields">
            <label class="field">
              <span>Text input</span>
              <input
                v-model="text"
                type="text"
                placeholder="Type something..."
                data-track="text-input"
              />
            </label>
            <label class="field">
              <span>Select</span>
              <select v-model="plan" data-track="my-select">
                <option value="a">Option A</option>
                <option value="b">Option B</option>
                <option value="c">Option C</option>
              </select>
            </label>
            <label class="field">
              <span>Disabled</span>
              <input type="text" data-track="disabled-input" disabled value="cannot type" />
            </label>
          </div>
        </section>

        <section class="section">
          <h2>Ambient <span class="pill ambient">ambient</span></h2>
          <div class="scroll-box" data-track="scroll-box">
            <p class="muted">Scroll inside this box to trigger a scroll event.</p>
            <div style="height: 300px"></div>
          </div>
        </section>

        <section class="section">
          <h2>Cost</h2>
          <p class="muted">
            Render a long list, then pick a row. The first lookup after a change builds the index;
            the next ones use it.
          </p>
          <div class="controls" data-controls>
            <button
              v-for="n in rowOptions"
              :key="n"
              class="ghost"
              :class="{ active: rowCount === n }"
              @click="rowCount = n"
            >
              {{ n.toLocaleString() }} rows
            </button>
          </div>
          <BigList :rows="rowCount" />
        </section>
      </div>

      <aside ref="logPanel" class="log" data-log-panel>
        <div class="log-header">
          <h2>Event Log <span v-if="entries.length" class="badge">{{ entries.length }}</span></h2>
          <span class="muted">
            Last lookup:
            <strong id="last-lookup">{{
              lastLookupMs === null ? '—' : `${lastLookupMs.toFixed(2)} ms`
            }}</strong>
          </span>
          <button v-if="entries.length" class="ghost" @click="entries = []">Clear</button>
        </div>
        <p v-if="!entries.length" class="muted">Interact with the elements on the left...</p>
        <div v-for="e in entries" :key="e.id" class="log-row" :data-entry="e.id">
          <span class="faint">{{ e.time }}</span>
          <span class="pill" :class="e.category">{{ e.eventType }}</span>
          <code>&lt;{{ e.targetTag }}&gt;</code>
          <span class="component" data-field="component">{{ e.componentName ?? 'null' }}</span>
          <span class="lookup" data-field="lookup">{{
            e.lookupMs === null ? '—' : `${e.lookupMs.toFixed(2)} ms`
          }}</span>
          <code class="props" data-field="props">{{ e.props }}</code>
        </div>
      </aside>
    </div>
  </div>
</template>

<style>
.root {
  max-width: 1040px;
  margin: 0 auto;
  padding: 40px 24px;
}
.header {
  display: flex;
  align-items: baseline;
  gap: 10px;
  margin-bottom: 32px;
  padding-bottom: 20px;
  border-bottom: 1px solid var(--border);
}
.header h1 {
  font-size: 20px;
  font-weight: 600;
  letter-spacing: -0.02em;
}
.subtitle {
  font-size: 13px;
  color: var(--fg-faint);
  font-family: var(--font-mono);
}
.nav {
  margin-left: auto;
  font-size: 13px;
  color: var(--pointer);
}
.grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 24px;
  align-items: start;
}
.column {
  display: flex;
  flex-direction: column;
  gap: 20px;
}
.section {
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 20px;
}
.section h2,
.log h2 {
  font-size: 14px;
  font-weight: 600;
  margin-bottom: 12px;
  display: flex;
  gap: 8px;
  align-items: center;
}
.muted {
  color: var(--fg-muted);
  font-size: 13px;
  margin-bottom: 8px;
}
.faint {
  color: var(--fg-faint);
  font-family: var(--font-mono);
  font-size: 11px;
}
.controls {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 8px;
}
.btn {
  padding: 8px 16px;
  font-size: 13px;
  font-weight: 500;
  background: var(--fg);
  color: var(--bg);
  border: none;
  border-radius: 6px;
  cursor: pointer;
}
.ghost {
  padding: 4px 10px;
  font-size: 12px;
  background: none;
  border: 1px solid var(--border-strong);
  border-radius: 6px;
  cursor: pointer;
}
.ghost.active {
  background: var(--fg);
  color: var(--bg);
}
.link {
  padding: 8px 16px;
  font-size: 13px;
  color: var(--pointer);
}
.outline,
.dashed {
  padding: 8px 16px;
  font-size: 13px;
  font-family: var(--font-mono);
  border: 1px solid var(--border-strong);
  border-radius: 6px;
  cursor: pointer;
  user-select: none;
}
.dashed {
  border-style: dashed;
}
.card {
  padding: 6px;
  border: 1px solid var(--border);
  border-radius: 8px;
  background: var(--bg-subtle);
}
.fields {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.field {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 12px;
  color: var(--fg-muted);
}
.field input,
.field select {
  padding: 8px 12px;
  font-size: 13px;
  border: 1px solid var(--border);
  border-radius: 6px;
  color: var(--fg);
}
.scroll-box {
  height: 100px;
  overflow: auto;
  border: 1px solid var(--border);
  border-radius: 6px;
  padding: 12px;
}
.big-list {
  max-height: 200px;
  overflow: auto;
  font-size: 12px;
  font-family: var(--font-mono);
  padding-left: 0;
  list-style: none;
}
.big-list li {
  display: flex;
  gap: 8px;
  align-items: center;
  padding: 2px 0;
}
.row-btn {
  font-size: 11px;
  padding: 1px 8px;
  border: 1px solid var(--border-strong);
  border-radius: 4px;
  background: none;
  cursor: pointer;
}
.pill {
  font-size: 11px;
  font-weight: 500;
  font-family: var(--font-mono);
  padding: 2px 8px;
  border-radius: 99px;
}
.pill.pointer {
  color: var(--pointer);
  background: var(--pointer-bg);
}
.pill.form {
  color: var(--form);
  background: var(--form-bg);
}
.pill.ambient {
  color: var(--ambient);
  background: var(--ambient-bg);
}
.log {
  background: var(--bg-subtle);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 16px;
  max-height: calc(100vh - 140px);
  overflow: auto;
  position: sticky;
  top: 20px;
}
.log-header {
  display: flex;
  align-items: baseline;
  gap: 12px;
  justify-content: space-between;
  margin-bottom: 8px;
}
.badge {
  font-size: 11px;
  font-family: var(--font-mono);
  background: var(--border);
  border-radius: 99px;
  padding: 0 6px;
}
.log-row {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: baseline;
  padding: 6px 0;
  border-bottom: 1px solid var(--border);
  font-size: 12px;
}
.log-row code {
  font-family: var(--font-mono);
  font-size: 11px;
}
.component {
  font-weight: 600;
}
.lookup {
  font-family: var(--font-mono);
  font-size: 11px;
  color: var(--ambient);
}
.props {
  width: 100%;
  color: var(--fg-muted);
  word-break: break-all;
}
.modal-backdrop {
  position: fixed;
  inset: 0;
  background: rgb(0 0 0 / 0.3);
  display: grid;
  place-items: center;
}
.modal {
  background: var(--bg);
  padding: 24px;
  border-radius: var(--radius);
  display: flex;
  flex-direction: column;
  gap: 12px;
  font-size: 13px;
}
</style>
