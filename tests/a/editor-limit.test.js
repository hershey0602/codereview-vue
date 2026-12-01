import { afterEach, describe, expect, it } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { defineComponent, ref } from 'vue'
import SyntaxCodeEditor from '../../src/components/common/SyntaxCodeEditor.vue'
let wrapper
afterEach(() => wrapper?.unmount())
function editor(source, limit = 20000) {
  wrapper = mount(
    defineComponent({
      components: { SyntaxCodeEditor },
      setup: () => ({ code: ref(source), limit }),
      template:
        '<SyntaxCodeEditor v-model="code" :max-length="limit" label="限额代码" />',
    }),
  )
  return wrapper.get('textarea').element
}
async function insert(element, text, cancelable = true) {
  const event = new InputEvent('beforeinput', {
    bubbles: true,
    cancelable,
    inputType: 'insertText',
    data: text,
  })
  element.dispatchEvent(event)
  if (!event.defaultPrevented) {
    element.setRangeText(
      text,
      element.selectionStart,
      element.selectionEnd,
      'end',
    )
    element.dispatchEvent(
      new InputEvent('input', {
        bubbles: true,
        inputType: 'insertText',
        data: text,
      }),
    )
  }
  await flushPromises()
  return event
}
describe('editor limit preserves edit position', () => {
  it.each([0, 10000, 20000])(
    'rejects overflow at position %i without moving the caret',
    async (position) => {
      const source = 'a'.repeat(20000),
        input = editor(source)
      input.setSelectionRange(position, position)
      const event = await insert(input, 'b')
      expect(input.value).toBe(source)
      expect(input.selectionStart).toBe(position)
      expect(input.selectionEnd).toBe(position)
      expect(event.defaultPrevented).toBe(true)
      expect(wrapper.vm.code).toBe(source)
    },
  )
  it('preserves the original backward selection on rejected replacement', async () => {
    const input = editor('abcd', 4)
    input.setSelectionRange(1, 3, 'backward')
    await insert(input, 'XYZ')
    expect(input.value).toBe('abcd')
    expect([
      input.selectionStart,
      input.selectionEnd,
      input.selectionDirection,
    ]).toEqual([1, 3, 'backward'])
  })
  it('allows a replacement that stays within the limit', async () => {
    const input = editor('abcd', 4)
    input.setSelectionRange(1, 3)
    const event = await insert(input, 'XY')
    expect(event.defaultPrevented).toBe(false)
    expect(wrapper.vm.code).toBe('aXYd')
    expect(input.selectionStart).toBe(3)
  })
  it('restores selection and scroll when beforeinput cannot be cancelled', async () => {
    const input = editor('abcd', 4)
    input.setSelectionRange(1, 3, 'backward')
    input.scrollLeft = 25
    input.scrollTop = 10
    await insert(input, 'XYZ', false)
    expect(input.value).toBe('abcd')
    expect([
      input.selectionStart,
      input.selectionEnd,
      input.selectionDirection,
    ]).toEqual([1, 3, 'backward'])
    expect([input.scrollLeft, input.scrollTop]).toEqual([25, 10])
  })
  it('restores the pre-composition selection when the IME commit exceeds the limit', async () => {
    const input = editor('abcd', 4)
    input.setSelectionRange(1, 2, 'backward')
    input.dispatchEvent(
      new CompositionEvent('compositionstart', { bubbles: true }),
    )
    input.setRangeText('中文', 1, 2, 'end')
    input.dispatchEvent(
      new InputEvent('input', {
        bubbles: true,
        isComposing: true,
        data: '中文',
        inputType: 'insertCompositionText',
      }),
    )
    expect(wrapper.vm.code).toBe('abcd')
    input.dispatchEvent(
      new CompositionEvent('compositionend', { bubbles: true, data: '中文' }),
    )
    await flushPromises()
    expect(input.value).toBe('abcd')
    expect([
      input.selectionStart,
      input.selectionEnd,
      input.selectionDirection,
    ]).toEqual([1, 2, 'backward'])
    expect(wrapper.get('[role=alert]').text()).toContain('最多 4 字符')
  })
  it('accepts an IME replacement within the limit and keeps its caret', async () => {
    const input = editor('abcd', 4)
    input.setSelectionRange(1, 3)
    input.dispatchEvent(
      new CompositionEvent('compositionstart', { bubbles: true }),
    )
    input.setRangeText('中文', 1, 3, 'end')
    input.dispatchEvent(
      new InputEvent('input', {
        bubbles: true,
        isComposing: true,
        data: '中文',
      }),
    )
    input.dispatchEvent(
      new CompositionEvent('compositionend', { bubbles: true, data: '中文' }),
    )
    await flushPromises()
    expect(wrapper.vm.code).toBe('a中文d')
    expect(input.selectionStart).toBe(3)
  })
  it('counts Unicode code points while preserving UTF-16 selection offsets', async () => {
    const input = editor('😀😀😀😀', 4)
    input.setSelectionRange(2, 4)
    await insert(input, '中')
    expect(wrapper.vm.code).toBe('😀中😀😀')
    expect(input.selectionStart).toBe(3)
  })
})
