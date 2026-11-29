import { h, type FunctionalComponent } from 'vue'

// Function components cannot be written as a single-file component. Without a
// `props` option, Vue passes only class, style and listeners through, so the
// attributes are spread by hand.
export const WithDisplayName: FunctionalComponent = (_props, { slots, attrs }) =>
  h('label', { ...attrs, class: 'with-display-name' }, slots.default?.())
WithDisplayName.displayName = 'FancyLabel'

export const PlainLabel: FunctionalComponent = function PlainLabel(_props, { slots, attrs }) {
  return h('label', { ...attrs, class: 'plain-label' }, slots.default?.())
}
