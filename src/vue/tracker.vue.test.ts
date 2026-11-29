// Integration tests with the real Vue production build and templates compiled
// for production (see vitest.config.ts). They go through the public entry only:
// init(), on(), a real DOM event, then the track event. No fake vnodes.
import { createApp, createSSRApp, nextTick, type App, type Component } from 'vue'
import { describe, it, expect, afterEach } from 'vitest'
import { init } from './index'
import type { ListenerOptions, Tracker, TrackEvent } from './index'
import StaticButton from './fixtures/StaticButton.vue'
import Listeners from './fixtures/Listeners.vue'
import Names from './fixtures/Names.vue'
import Content from './fixtures/Content.vue'
import Features from './fixtures/Features.vue'
import { holdAsyncPanel } from './fixtures/store'
import Toggle from './fixtures/Toggle.vue'

let apps: { app: App; container: Element }[] = []
let tracker: Tracker | null = null

function mount(component: Component, container: Element = document.createElement('div')): Element {
  if (!container.isConnected) document.body.appendChild(container)
  const app = createApp(component)
  app.mount(container)
  apps.push({ app, container })
  return container
}

function $(selector: string): Element {
  const el = document.querySelector(selector)
  if (el === null) throw new Error(`no element for ${selector}`)
  return el
}

function track(eventType = 'click', options?: ListenerOptions): TrackEvent[] {
  tracker ??= init()
  const events: TrackEvent[] = []
  tracker.on(eventType, (event) => events.push(event), options)
  return events
}

function last(events: TrackEvent[]): TrackEvent {
  return events[events.length - 1]
}

function click(el: Element): void {
  el.dispatchEvent(new MouseEvent('click', { bubbles: true }))
}

/** Lets pending promises (async setup, Suspense) settle. */
function flush(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 10))
}

async function rerender(bump = '#bump'): Promise<void> {
  click($(bump))
  await nextTick()
}

afterEach(() => {
  tracker?.destroy()
  tracker = null
  for (const { app, container } of apps) {
    app.unmount()
    container.remove()
  }
  apps = []
  document.body.replaceChildren()
})

describe('test setup', () => {
  it('runs on the Vue production build, which leaves no component data on elements', () => {
    mount(StaticButton)
    const button = $('#buy')

    // The development build writes both of these on every element.
    expect('__vnode' in button).toBe(false)
    expect('__vueParentComponent' in button).toBe(false)
  })
})

describe('static elements after a re-render', () => {
  it('reports the component name and target props of a static button with a listener', async () => {
    mount(StaticButton)
    await rerender()
    expect($('#count').textContent).toBe('1')

    const events = track()
    click($('#buy'))

    expect(events).toHaveLength(1)
    expect(events[0].targetElement).toBe($('#buy'))
    expect(events[0].componentName).toBe('StaticButton')
    expect(events[0].targetProps).toMatchObject({ id: 'buy', 'data-track': 'buy' })
    expect(typeof events[0].targetProps?.onClick).toBe('function')
  })
})

describe('static elements without a binding', () => {
  it('reports the target props of a static link after a re-render', async () => {
    mount(StaticButton)
    await rerender()
    const events = track()
    click($('#home'))

    expect(events[0].targetElement).toBe($('#home'))
    expect(events[0].componentName).toBe('StaticButton')
    expect(events[0].targetProps).toEqual({ id: 'home', href: '#home', 'data-track': 'home' })
  })
})

describe('interactive elements', () => {
  it('reports a click on a div with a Vue click listener', async () => {
    mount(Listeners)
    await rerender()
    const events = track()
    click($('#plain-click'))

    expect(events).toHaveLength(1)
    expect(events[0].targetElement).toBe($('#plain-click'))
    expect(events[0].componentName).toBe('Listeners')
    expect(events[0].targetProps).toMatchObject({ id: 'plain-click', 'data-track': 'card' })
  })

  it.each(['#once', '#capture', '#passive'])('counts a listener with a modifier (%s)', (id) => {
    mount(Listeners)
    const events = track()
    click($(id))
    expect(events.map((e) => e.targetElement)).toEqual([$(id)])
  })

  it.each(['#mousedown', '#pointerup'])(
    'counts a click-related listener for a click (%s)',
    (id) => {
      mount(Listeners)
      const events = track()
      click($(id))
      expect(events.map((e) => e.targetElement)).toEqual([$(id)])
    },
  )

  it('counts a listener for another pointer event type', () => {
    mount(Listeners)
    const events = track('touchstart')
    $('#touch').dispatchEvent(new Event('touchstart', { bubbles: true }))
    expect(events.map((e) => e.targetElement)).toEqual([$('#touch')])
  })

  it('does not count a listener for another event type', () => {
    mount(Listeners)
    const events = track()
    click($('#keydown-only'))
    click($('#no-listener'))
    click($('#pointer-down-camel'))
    expect(events).toHaveLength(0)
  })

  it('does not count a listener that Vue removed', async () => {
    mount(Listeners)
    const events = track('click', { selector: '#removable' })
    click($('#removable'))
    expect(events).toHaveLength(1)

    await rerender('#disarm')
    click($('#removable'))
    expect(events).toHaveLength(1)
  })

  it('reports the element with the listener, not its child, for a click on the child', () => {
    mount(Listeners)
    const events = track()
    click($('#child'))
    expect(events.map((e) => e.targetElement)).toEqual([$('#parent')])
    expect(events[0].targetProps).toMatchObject({ id: 'parent' })
  })
})

describe('component name', () => {
  async function clickAfterRerender(selector: string): Promise<TrackEvent> {
    mount(Names)
    await rerender()
    const events = track()
    click($(selector))
    expect(events).toHaveLength(1)
    expect(events[0].targetElement).toBe($(selector))
    return events[0]
  }

  it('reports the component that receives slot content, not the one that wrote it', async () => {
    const event = await clickAfterRerender('#in-card')
    expect(event.componentName).toBe('Card')
    expect(event.targetProps).toMatchObject({ id: 'in-card', 'data-track': 'slot' })
  })

  it('reports attributes and listeners that a parent put on the root element of a component', async () => {
    const event = await clickAfterRerender('#my-button')
    expect(event.componentName).toBe('MyButton')
    expect(event.targetProps).toMatchObject({
      id: 'my-button',
      'data-track': 'buy',
      class: 'my-button',
    })
    expect(typeof event.targetProps?.onClick).toBe('function')
  })

  it('skips a component without a name', async () => {
    const event = await clickAfterRerender('#in-unnamed')
    expect(event.componentName).toBe('Names')
  })

  it('skips the built-in Transition component', async () => {
    const event = await clickAfterRerender('#in-transition')
    expect(event.componentName).toBe('Names')
  })

  it('reports a library component with its own name', async () => {
    const event = await clickAfterRerender('#router-link')
    expect(event.componentName).toBe('RouterLink')
    expect(event.targetProps).toMatchObject({ id: 'router-link', href: '#home' })
  })

  it('reports the displayName of a function component', async () => {
    const event = await clickAfterRerender('#display-name')
    expect(event.componentName).toBe('FancyLabel')
  })

  it('reports the function name of a function component without a displayName', async () => {
    const event = await clickAfterRerender('#plain-label')
    expect(event.componentName).toBe('PlainLabel')
  })
})

describe('target props', () => {
  it('reports an empty object for an element that Vue rendered without props', async () => {
    mount(Content)
    await rerender()
    const events = track()
    click($('#wrap-bare > button'))

    expect(events[0].componentName).toBe('Content')
    expect(events[0].targetProps).toEqual({})
  })

  it('reports v-html content with the component of its nearest Vue ancestor and null props', async () => {
    mount(Content)
    await rerender()
    const events = track()
    click($('#injected'))
    click($('#injected'))

    expect(events).toHaveLength(2)
    for (const event of events) {
      expect(event.targetElement).toBe($('#injected'))
      expect(event.componentName).toBe('Content')
      expect(event.targetProps).toBeNull()
    }
  })

  it('reports an element of a long static run like v-html content', async () => {
    mount(Content)
    await rerender()
    const events = track()
    click($('a.static[href="#s3"]'))

    expect(events[0].componentName).toBe('Content')
    expect(events[0].targetProps).toBeNull()
  })

  it('maps a static element that follows a long static run', async () => {
    mount(Content)
    await rerender()
    const events = track()
    click($('#after-static'))

    expect(events[0].targetProps).toMatchObject({ id: 'after-static', 'data-track': 'after' })
  })
})

describe('nodes that Vue did not insert', () => {
  it('reports null props for the inserted node and never the props of another element', async () => {
    mount(Content)
    // A browser extension or a widget adds a node between Vue's siblings.
    const foreign = document.createElement('li')
    foreign.innerHTML = '<button id="foreign">foreign</button>'
    $('#list').insertBefore(foreign, $('#dynamic-item').nextSibling)
    await rerender()

    const events = track()
    click($('#foreign'))
    click($('#static-item'))

    expect(events[0].targetElement).toBe($('#foreign'))
    expect(events[0].componentName).toBe('Content')
    expect(events[0].targetProps).toBeNull()

    // The position of the static item is no longer sure, so it gets null, not
    // the props of the foreign button. Its component name is still known.
    expect(events[1].targetElement).toBe($('#static-item'))
    expect(events[1].componentName).toBe('Content')
    expect(events[1].targetProps).toBeNull()
  })

  it('reports null props for a node that took the place of a Vue node of another tag', async () => {
    mount(Content)
    // Same number of nodes, but a <div> where Vue rendered an <li>.
    const impostor = document.createElement('div')
    impostor.id = 'impostor'
    impostor.setAttribute('role', 'button')
    $('#list').replaceChild(impostor, $('#static-item').parentElement!)
    await rerender()

    const events = track()
    click(impostor)
    expect(events[0].targetElement).toBe(impostor)
    expect(events[0].targetProps).toBeNull()
  })

  it('keeps the data of a neighbour that Vue still knows', async () => {
    mount(Content)
    $('#list').insertBefore(document.createElement('li'), $('#dynamic-item'))
    await rerender()

    const events = track()
    $('#dynamic-item').setAttribute('role', 'button')
    click($('#dynamic-item'))

    expect(events[0].targetProps).toMatchObject({ id: 'dynamic-item', 'data-count': 1 })
  })
})

describe('Vue features', () => {
  async function mountFeatures(): Promise<void> {
    mount(Features)
    await flush()
    await rerender()
  }

  async function clickOne(selector: string): Promise<TrackEvent> {
    const events = track()
    click($(selector))
    expect(events).toHaveLength(1)
    expect(events[0].targetElement).toBe($(selector))
    return events[0]
  }

  it('reports content inside a Teleport', async () => {
    await mountFeatures()
    expect($('#modal-ok').parentElement?.parentElement).toBe(document.body)

    const event = await clickOne('#modal-ok')
    expect(event.componentName).toBe('Modal')
    expect(event.targetProps).toMatchObject({ id: 'modal-ok', 'data-track': 'modal-ok' })
  })

  it('reports content inside a disabled Teleport, which stays in place', async () => {
    await mountFeatures()
    expect(apps[0].container.contains($('#inline-ok'))).toBe(true)

    const event = await clickOne('#inline-ok')
    expect(event.componentName).toBe('Modal')
    expect(event.targetProps).toMatchObject({ id: 'inline-ok', 'data-track': 'inline-ok' })
  })

  it('reports a static element that follows a disabled Teleport', async () => {
    await mountFeatures()
    const event = await clickOne('#after-inline')
    expect(event.componentName).toBe('Modal')
    expect(event.targetProps).toMatchObject({ id: 'after-inline', 'data-track': 'after-inline' })
  })

  it('reports the elements of a component with more than one root element', async () => {
    await mountFeatures()
    const event = await clickOne('#multi-b')
    expect(event.componentName).toBe('MultiRoot')
    expect(event.targetProps).toMatchObject({ id: 'multi-b', 'data-track': 'multi-b' })
  })

  it('reports content inside KeepAlive, also after the view was cached and shown again', async () => {
    await mountFeatures()
    await rerender('#switch-view')
    expect(document.querySelector('#cached')).toBeNull()
    await rerender('#switch-view')
    await rerender()

    const event = await clickOne('#cached')
    expect(event.componentName).toBe('Cached')
    expect(event.targetProps).toMatchObject({ id: 'cached', 'data-track': 'cached' })
  })

  it('skips KeepAlive when it is the nearest component with a name', async () => {
    await mountFeatures()
    const event = await clickOne('#kept-unnamed')
    expect(event.componentName).toBe('Features')
  })

  it('reports the Suspense fallback, then the resolved content', async () => {
    const release = holdAsyncPanel()
    await mountFeatures()

    const fallback = await clickOne('#fallback')
    expect(fallback.componentName).toBe('Features')
    expect(fallback.targetProps).toMatchObject({ id: 'fallback', 'data-track': 'fallback' })

    release()
    await flush()
    expect(document.querySelector('#fallback')).toBeNull()
    await rerender()

    const resolved = await clickOne('#resolved')
    expect(resolved.componentName).toBe('AsyncPanel')
    expect(resolved.targetProps).toMatchObject({ id: 'resolved', 'data-track': 'resolved' })
  })

  it('reports the items of a TransitionGroup with the component that rendered them', async () => {
    await mountFeatures()
    const event = await clickOne('#group > li:nth-child(2) > button')
    expect(event.componentName).toBe('Features')
    expect(event.targetProps).toEqual({ class: 'item', 'data-track': 'item' })
  })
})

describe('changes with time', () => {
  it('reports an element that mounted after the first lookup', async () => {
    mount(Toggle)
    const events = track()
    click($('#bump'))
    await nextTick()
    await rerender('#toggle')

    click($('#late'))
    expect(last(events).targetElement).toBe($('#late'))
    expect(last(events).componentName).toBe('Late')
    expect(last(events).targetProps).toMatchObject({ id: 'late', 'data-track': 'late' })
  })

  it('reports no stale data for an element whose component unmounted', async () => {
    mount(Toggle)
    await rerender('#toggle')
    const events = track('click', { selector: '#late' })
    const late = $('#late')
    click(late)
    expect(events[0].componentName).toBe('Late')

    await rerender('#toggle')
    expect(late.isConnected).toBe(false)
    // Something outside Vue keeps the old node and puts it back on the page.
    $('#toggle-root').appendChild(late)
    click(late)

    expect(events[1].targetElement).toBe(late)
    expect(events[1].componentName).toBe('Toggle')
    expect(events[1].targetProps).toBeNull()
  })

  it('reports no stale data for an element that v-if removed while its component stays mounted', async () => {
    mount(Toggle)
    await rerender('#toggle')
    const events = track('click', { selector: '#inline-late' })
    const inline = $('#inline-late')
    click(inline)
    expect(events[0].componentName).toBe('Toggle')

    await rerender('#toggle')
    // Something outside Vue puts the old node back, outside any app.
    document.body.appendChild(inline)
    click(inline)

    expect(events[1].targetElement).toBe(inline)
    expect(events[1].componentName).toBeNull()
    expect(events[1].targetProps).toBeNull()
  })

  it('reports an app that mounted after init()', async () => {
    const events = track()
    mount(StaticButton)
    await rerender()
    click($('#buy'))

    expect(last(events).componentName).toBe('StaticButton')
    expect(last(events).targetProps).toMatchObject({ id: 'buy' })
  })

  it('reports every Vue app on the page with one tracker', async () => {
    mount(StaticButton)
    mount(Toggle)
    await rerender('#toggle')
    const events = track()
    click($('#buy'))
    click($('#late'))

    expect(events.map((e) => e.componentName)).toEqual(['StaticButton', 'Late'])
  })

  it('reads the data when the event occurs, so a debounced callback gets it after an unmount', async () => {
    mount(Toggle)
    await rerender('#toggle')
    tracker = init({ debounce: 20 })
    const events = track('click', { selector: '#late' })
    click($('#late'))
    await rerender('#toggle')
    expect(document.querySelector('#late')).toBeNull()

    await new Promise((resolve) => setTimeout(resolve, 40))
    expect(events).toHaveLength(1)
    expect(events[0].componentName).toBe('Late')
    expect(events[0].targetProps).toMatchObject({ id: 'late' })
  })

  it('reports an app that was rendered on the server and hydrated', async () => {
    // Server markup: the same component rendered once to HTML.
    const server = document.createElement('div')
    createApp(StaticButton).mount(server)
    const container = document.createElement('div')
    container.innerHTML = server.innerHTML
    document.body.appendChild(container)
    const serverButton = container.querySelector('#buy')

    const app = createSSRApp(StaticButton)
    app.mount(container)
    apps.push({ app, container })
    // Hydration kept the server node: nothing was rendered again.
    expect($('#buy')).toBe(serverButton)

    await rerender()
    const events = track()
    click($('#buy'))
    expect(events[0].componentName).toBe('StaticButton')
    expect(events[0].targetProps).toMatchObject({ id: 'buy', 'data-track': 'buy' })
  })
})
