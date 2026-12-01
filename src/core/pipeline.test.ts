import { describe, it, expect, vi } from 'vitest'
import { createPipeline, type PipelineConfig } from './pipeline'
import { type CompleteAdapter, noAdapter } from './adapter'

function makeConfig(overrides: Partial<PipelineConfig> = {}): PipelineConfig {
  return {
    ignoreSelectors: [],
    adapter: noAdapter,
    ...overrides,
  }
}

describe('createPipeline', () => {
  it('fills componentName and targetProps from the adapter', () => {
    const adapter: CompleteAdapter = {
      hasEventHandler: () => false,
      getComponentName: vi.fn(() => 'SubmitButton'),
      getProps: vi.fn(() => ({ children: 'Submit' })),
    }
    const config = makeConfig({ adapter })
    const pipeline = createPipeline(config)
    const callback = vi.fn()

    pipeline.addListener('click', callback, {})

    const button = document.createElement('button')
    button.textContent = 'Submit'
    document.body.appendChild(button)

    const event = new MouseEvent('click', { bubbles: true })
    Object.defineProperty(event, 'target', { value: button })
    const returned = pipeline.handleEvent(event)

    expect(callback).toHaveBeenCalledOnce()
    const trackEvent = callback.mock.calls[0][0]
    expect(returned).toBe(trackEvent)
    expect(trackEvent.nativeEvent.type).toBe('click')
    expect(trackEvent.targetElement).toBe(button)
    expect(trackEvent.componentName).toBe('SubmitButton')
    expect(trackEvent.targetProps).toEqual({ children: 'Submit' })
    expect(adapter.getComponentName).toHaveBeenCalledWith(button)
    expect(adapter.getProps).toHaveBeenCalledWith(button)

    button.remove()
  })

  it('reports null componentName and targetProps without an adapter', () => {
    const pipeline = createPipeline(makeConfig())
    const button = document.createElement('button')
    document.body.appendChild(button)

    const event = new MouseEvent('click', { bubbles: true })
    Object.defineProperty(event, 'target', { value: button })
    const trackEvent = pipeline.handleEvent(event)

    expect(trackEvent?.targetElement).toBe(button)
    expect(trackEvent?.componentName).toBeNull()
    expect(trackEvent?.targetProps).toBeNull()
    button.remove()
  })

  it('skips non-interactive element for pointer events', () => {
    const config = makeConfig()
    const pipeline = createPipeline(config)
    const callback = vi.fn()

    pipeline.addListener('click', callback, {})

    const div = document.createElement('div')
    document.body.appendChild(div)

    const event = new MouseEvent('click', { bubbles: true })
    Object.defineProperty(event, 'target', { value: div })
    expect(pipeline.handleEvent(event)).toBeNull()

    expect(callback).not.toHaveBeenCalled()
    div.remove()
  })

  it('passes form events directly (no interactive detection)', () => {
    const config = makeConfig()
    const pipeline = createPipeline(config)
    const callback = vi.fn()

    pipeline.addListener('input', callback, {})

    const input = document.createElement('input')
    document.body.appendChild(input)

    const event = new Event('input', { bubbles: true })
    Object.defineProperty(event, 'target', { value: input })
    pipeline.handleEvent(event)

    expect(callback).toHaveBeenCalledOnce()
    input.remove()
  })

  it('passes ambient events directly (no interactive detection)', () => {
    const config = makeConfig()
    const pipeline = createPipeline(config)
    const callback = vi.fn()

    pipeline.addListener('scroll', callback, {})

    const div = document.createElement('div')
    document.body.appendChild(div)

    const event = new Event('scroll', { bubbles: true })
    Object.defineProperty(event, 'target', { value: div })
    pipeline.handleEvent(event)

    expect(callback).toHaveBeenCalledOnce()
    div.remove()
  })

  it('skips element matching ignoreSelectors', () => {
    const config = makeConfig({ ignoreSelectors: ['.no-track'] })
    const pipeline = createPipeline(config)
    const callback = vi.fn()

    pipeline.addListener('click', callback, {})

    const button = document.createElement('button')
    button.className = 'no-track'
    document.body.appendChild(button)

    const event = new MouseEvent('click', { bubbles: true })
    Object.defineProperty(event, 'target', { value: button })
    pipeline.handleEvent(event)

    expect(callback).not.toHaveBeenCalled()
    button.remove()
  })

  it('applies global debounce config to listeners', () => {
    const config = makeConfig({ debounce: 200 })
    const pipeline = createPipeline(config)
    const callback = vi.fn()

    vi.useFakeTimers()

    pipeline.addListener('click', callback, {})

    const button = document.createElement('button')
    document.body.appendChild(button)

    const event = new MouseEvent('click', { bubbles: true })
    Object.defineProperty(event, 'target', { value: button })
    pipeline.handleEvent(event)

    expect(callback).not.toHaveBeenCalled()
    vi.advanceTimersByTime(200)
    expect(callback).toHaveBeenCalledOnce()

    button.remove()
    vi.useRealTimers()
  })

  it('updates lastEvent after successful tracking', () => {
    const config = makeConfig()
    const pipeline = createPipeline(config)

    pipeline.addListener('click', () => {}, {})

    const button = document.createElement('button')
    document.body.appendChild(button)

    const event = new MouseEvent('click', { bubbles: true })
    Object.defineProperty(event, 'target', { value: button })
    pipeline.handleEvent(event)

    expect(pipeline.getLastEvent()).not.toBeNull()
    expect(pipeline.getLastEvent()?.nativeEvent.type).toBe('click')

    button.remove()
  })
})
