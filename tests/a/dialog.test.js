import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { h } from 'vue'
import BaseDialog from '../../src/components/common/BaseDialog.vue'
let wrapper
beforeEach(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true
  }
  HTMLDialogElement.prototype.close = function () {
    this.open = false
  }
})
afterEach(() => {
  if (wrapper?.exists()) wrapper.unmount()
})
it('does not read a cleared dialog ref when a child click unmounts the modal', async () => {
  const onError = vi.fn()
  wrapper = mount(BaseDialog, {
    props: { modelValue: true, title: 'Exit' },
    slots: {
      default: () => h('button', { onClick: () => wrapper.unmount() }, 'Leave'),
    },
    global: { config: { errorHandler: onError } },
  })
  await flushPromises()
  await wrapper
    .findAll('button')
    .find((button) => button.text() === 'Leave')
    .trigger('click')
  expect(onError).not.toHaveBeenCalled()
})
it('closes only on a real backdrop click and respects busy', async () => {
  wrapper = mount(BaseDialog, { props: { modelValue: true, title: 'Backup' } })
  await flushPromises()
  wrapper.get('dialog').element.getBoundingClientRect = () => ({
    left: 100,
    top: 100,
    right: 400,
    bottom: 400,
  })
  await wrapper.get('dialog').trigger('click', { clientX: 150, clientY: 150 })
  expect(wrapper.emitted('update:modelValue')).toBeUndefined()
  await wrapper.setProps({ busy: true })
  await wrapper.get('dialog').trigger('click', { clientX: 0, clientY: 0 })
  expect(wrapper.emitted('update:modelValue')).toBeUndefined()
  await wrapper.setProps({ busy: false })
  await wrapper.get('dialog').trigger('click', { clientX: 0, clientY: 0 })
  expect(wrapper.emitted('update:modelValue')).toEqual([[false]])
})
