import type { CompleteAdapter } from '../core/adapter'
import { findComponentName } from './component-name'
import { hasVueListener } from './listeners'
import { walkApp, walkInstance, type Instance, type VNode } from './vnode-tree'

/** Where a DOM node is in the vnode tree. */
interface Placement {
  /** The component instance whose rendered tree contains the node. */
  readonly instance: Instance
  /** Null for a node of a static vnode: Vue rendered it, but with no vnode of its own. */
  readonly vnode: VNode | null
}

/**
 * Creates an adapter with its own index from DOM node to the component instance
 * whose rendered tree contains it. The index stores instances, not vnodes:
 * a re-render replaces vnodes and keeps the instance.
 */
export function createVueAdapter(): CompleteAdapter {
  let instances = new WeakMap<Node, Instance>()
  // Nodes that a rebuild did not find, such as v-html content. Without this,
  // each event on them would rebuild the index again.
  let unresolved = new WeakSet<Node>()
  let rebuilds = 0
  // The core asks for the name and then the props of the same element in one
  // event. This keeps one walk for both, until the current task ends.
  let lastPlacement: { readonly node: Node; readonly placement: Placement | null } | null = null

  /** Walks every Vue app on the page. Returns the placement of `target`. */
  function rebuild(target: Node): Placement | null {
    instances = new WeakMap()
    unresolved = new WeakSet()
    rebuilds++
    let found: Placement | null = null
    for (const container of findContainers()) {
      walkApp(container, (node, instance, vnode) => {
        instances.set(node, instance)
        if (node === target) found = { instance, vnode }
        return false
      })
    }
    if (found === null) unresolved.add(target)
    return found
  }

  /** The current placement of `node`: from the tree of its indexed instance, or from a rebuild. */
  function place(node: Node): Placement | null {
    if (lastPlacement?.node === node) return lastPlacement.placement

    const placement = placeUncached(node)
    lastPlacement = { node, placement }
    queueMicrotask(() => (lastPlacement = null))
    return placement
  }

  function placeUncached(node: Node): Placement | null {
    const instance = liveInstance(node)
    if (instance !== null) {
      let found: Placement | null = null
      walkInstance(instance, (candidate, containing, vnode) => {
        if (candidate !== node) return false
        found = { instance: containing, vnode }
        return true
      })
      // Not in the tree any more (v-if removed it, for example): rebuild.
      if (found !== null) return found
    } else if (unresolved.has(node)) {
      return null
    }
    return rebuild(node)
  }

  /** The indexed instance of `node`, if it is still mounted. Does not walk. */
  function liveInstance(node: Node): Instance | null {
    const instance = instances.get(node)
    return instance !== undefined && !instance.isUnmounted ? instance : null
  }

  return {
    // The element itself only: the core already walks the ancestors.
    hasEventHandler: hasVueListener,

    // Context lookup: v-html content belongs to the component of its nearest
    // ancestor that Vue rendered. At most one rebuild per lookup.
    getComponentName(el) {
      const rebuildsBefore = rebuilds
      const own = place(el)
      if (own !== null) return findComponentName(own.instance)

      for (let node = el.parentElement; node !== null; node = node.parentElement) {
        const instance = liveInstance(node)
        if (instance !== null) return findComponentName(instance)
        if (rebuilds === rebuildsBefore && !unresolved.has(node)) {
          const placement = rebuild(node)
          if (placement !== null) return findComponentName(placement.instance)
        }
      }
      return null
    },

    // The element's own vnode only: targetProps must describe el itself.
    getProps(el) {
      const placement = place(el)
      if (placement === null || placement.vnode === null) return null
      return placement.vnode.props ?? {}
    },
  }
}

/** Mount containers of the Vue apps on the page. Vue sets `__vue_app__` on each. */
function findContainers(): Element[] {
  const containers: Element[] = []
  for (const el of document.querySelectorAll('*')) {
    if ((el as { __vue_app__?: unknown }).__vue_app__ != null) containers.push(el)
  }
  return containers
}
