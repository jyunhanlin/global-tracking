// Reads the vnode tree that Vue keeps in memory (see ADR-0002). Nothing here
// imports Vue: these are the shapes of the internals the adapter depends on.
// The underscore names are Vue's, not ours.

export interface Instance {
  readonly type: unknown
  readonly parent: Instance | null
  readonly subTree: VNode | null
  readonly isUnmounted: boolean
}

export interface VNode {
  readonly type: unknown
  readonly props: Readonly<Record<string, unknown>> | null
  readonly children: unknown
  readonly el: Node | null
  readonly anchor: Node | null
  readonly shapeFlag: number
  readonly component: Instance | null
  readonly suspense: { readonly activeBranch: VNode | null } | null
  readonly staticCount?: number
}

// ShapeFlags: the same values from Vue 3.0 to 3.5.
const ELEMENT = 1
const COMPONENT = 2 | 4
const ARRAY_CHILDREN = 16
const TELEPORT = 64
const SUSPENSE = 128

const TEXT_NODE = 3
const COMMENT_NODE = 8

/**
 * Called once for each DOM node that a vnode owns. `vnode` is null for the
 * nodes of a static vnode: Vue made them from an HTML string, with no vnode each.
 * Return true to stop the walk.
 */
export type Visit = (node: Node, instance: Instance, vnode: VNode | null) => boolean

interface Walk {
  readonly visit: Visit
  /** Enter child components. False for a walk of one instance only. */
  readonly deep: boolean
  stopped: boolean
}

/** Walks every vnode of the app mounted on `container`. */
export function walkApp(container: Element, visit: Visit): void {
  const root = (container as { _vnode?: VNode | null })._vnode
  if (root == null || root.component == null) return
  const walk: Walk = { visit, deep: true, stopped: false }
  placeSequence([root], container.firstChild, null, root.component, walk)
}

/** Walks the vnodes that `instance` rendered itself, without its child components. */
export function walkInstance(instance: Instance, visit: Visit): void {
  const subTree = instance.subTree
  if (subTree === null) return
  const walk: Walk = { visit, deep: false, stopped: false }
  visitVNode(subTree, firstNode(subTree), instance, walk)
}

/**
 * Places `children` on the DOM nodes from `first` up to `end` (exclusive).
 * A child with its own `el` is placed there. A child without one gets the node at
 * its position, as Vue's SSR hydration does, but only while the number of nodes
 * agrees with the vnodes: otherwise something else changed the DOM, and a
 * position could name a different element.
 */
function placeSequence(
  children: readonly VNode[],
  first: Node | null,
  end: Node | null,
  instance: Instance,
  walk: Walk,
): void {
  const parent = first?.parentNode ?? end?.parentNode ?? null
  const positional = parent !== null && countNodes(first, end) === sumSpans(children)
  let cursor: Node | null = positional ? first : null

  for (const child of children) {
    if (walk.stopped) return
    // Align again at each child that knows its node. Without the count guard,
    // only such children are placed.
    const own = firstNode(child)
    if (own !== null && own.parentNode === parent) cursor = own
    else if (!positional) cursor = null

    if (cursor === null) continue
    const span = spanOf(child)
    if (span < 0 || !visitVNode(child, cursor, instance, walk)) {
      cursor = null
      continue
    }
    cursor = skip(cursor, span)
  }
}

/** Returns false when `node` does not agree with `vnode`. */
function visitVNode(vnode: VNode, node: Node | null, instance: Instance, walk: Walk): boolean {
  if (node === null) return false
  const flag = vnode.shapeFlag

  if (flag & COMPONENT) {
    const child = vnode.component
    if (child === null || child.subTree === null) return false
    if (!walk.deep) return true
    return visitVNode(child.subTree, node, child, walk)
  }

  if (flag & ELEMENT) {
    if (!isElementOf(node, vnode.type)) return false
    if (walk.visit(node, instance, vnode)) return stop(walk)
    // String children and v-html content have no vnodes of their own.
    if (flag & ARRAY_CHILDREN) {
      placeSequence(vnode.children as VNode[], node.firstChild, null, instance, walk)
    }
    return true
  }

  if (flag & SUSPENSE) {
    const branch = vnode.suspense?.activeBranch ?? null
    return branch === null || visitVNode(branch, node, instance, walk)
  }

  if (flag & TELEPORT) return visitTeleport(vnode, instance, walk)

  switch (symbolKind(vnode)) {
    case 'fragment':
      placeSequence(vnode.children as VNode[], node.nextSibling, endOf(vnode, node), instance, walk)
      return true
    case 'static':
      // A static vnode stands for a run of nodes that Vue made from an HTML string.
      for (let i = 0, n: Node | null = node; i < spanOf(vnode) && n !== null; i++) {
        if (walk.visit(n, instance, null)) return stop(walk)
        n = n.nextSibling
      }
      return true
    case 'text':
      return node.nodeType === TEXT_NODE
    case 'comment':
      return node.nodeType === COMMENT_NODE
    case 'text-or-comment':
      return node.nodeType === TEXT_NODE || node.nodeType === COMMENT_NODE
    default:
      return false
  }
}

function visitTeleport(vnode: VNode, instance: Instance, walk: Walk): boolean {
  // Vue keeps `el` on the direct children of a Teleport, in its target and in
  // place when disabled. In the target they share the parent with nodes that
  // are not Vue's, so a position would not be safe there anyway.
  const children = Array.isArray(vnode.children) ? (vnode.children as VNode[]) : []
  for (const child of children) {
    if (walk.stopped) break
    const own = firstNode(child)
    if (own !== null) visitVNode(child, own, instance, walk)
  }
  return true
}

/** Number of DOM nodes that `vnode` takes in its parent, or -1 when unknown. */
function spanOf(vnode: VNode): number {
  const flag = vnode.shapeFlag
  if (flag & COMPONENT) {
    const subTree = vnode.component?.subTree ?? null
    return subTree === null ? -1 : spanOf(subTree)
  }
  if (flag & ELEMENT) return 1
  if (flag & SUSPENSE) {
    const branch = vnode.suspense?.activeBranch ?? null
    return branch === null ? 0 : spanOf(branch)
  }
  if (flag & TELEPORT) {
    // Start and end anchors; the children are in place only when disabled.
    if (!isDisabledTeleport(vnode)) return 2
    const inner = Array.isArray(vnode.children) ? sumSpans(vnode.children as VNode[]) : 0
    return inner < 0 ? -1 : 2 + inner
  }
  switch (symbolKind(vnode)) {
    case 'fragment': {
      const inner = sumSpans(vnode.children as VNode[])
      return inner < 0 ? -1 : 2 + inner
    }
    case 'static':
      return vnode.staticCount ?? -1
    case 'unknown':
      return -1
    default:
      return 1
  }
}

function sumSpans(children: readonly VNode[]): number {
  let total = 0
  for (const child of children) {
    const span = spanOf(child)
    if (span < 0) return -1
    total += span
  }
  return total
}

type SymbolKind = 'fragment' | 'static' | 'text' | 'comment' | 'text-or-comment' | 'unknown'

/**
 * Fragment, Static, Text and Comment are symbols. From 3.4 they are registered
 * (`v-fgt`, `v-stc`, `v-txt`, `v-cmt`); the 3.2 production build creates them
 * without a description. So the kind comes from the shape of the vnode.
 */
function symbolKind(vnode: VNode): SymbolKind {
  if (typeof vnode.type !== 'symbol') return 'unknown'
  if ((vnode.staticCount ?? 0) > 0) return 'static'
  if (vnode.shapeFlag & ARRAY_CHILDREN || Array.isArray(vnode.children)) return 'fragment'
  switch (Symbol.keyFor(vnode.type)) {
    case 'v-txt':
      return 'text'
    case 'v-cmt':
      return 'comment'
    default:
      return 'text-or-comment'
  }
}

/** The first DOM node of `vnode`, when Vue still has it on the vnode. */
function firstNode(vnode: VNode): Node | null {
  if (vnode.shapeFlag & COMPONENT) {
    const subTree = vnode.component?.subTree ?? null
    return subTree === null ? null : firstNode(subTree)
  }
  return vnode.el
}

/** The end anchor of a fragment that starts at `start`. */
function endOf(vnode: VNode, start: Node): Node | null {
  if (vnode.anchor !== null && vnode.anchor.parentNode === start.parentNode) return vnode.anchor
  const span = spanOf(vnode)
  return span < 0 ? null : skip(start, span - 1)
}

function isDisabledTeleport(vnode: VNode): boolean {
  const disabled = vnode.props?.disabled
  return disabled === true || disabled === ''
}

function isElementOf(node: Node, type: unknown): boolean {
  return (
    node instanceof Element &&
    typeof type === 'string' &&
    node.localName.toLowerCase() === type.toLowerCase()
  )
}

function countNodes(first: Node | null, end: Node | null): number {
  let count = 0
  for (let node = first; node !== null && node !== end; node = node.nextSibling) count++
  return count
}

function skip(node: Node, count: number): Node | null {
  let current: Node | null = node
  for (let i = 0; i < count && current !== null; i++) current = current.nextSibling
  return current
}

function stop(walk: Walk): true {
  walk.stopped = true
  return true
}
