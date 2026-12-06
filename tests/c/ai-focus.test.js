import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia } from 'pinia'
import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, ref } from 'vue'
import QuestionAiAssistant from '../../src/components/ai/QuestionAiAssistant.vue'
import { useTestWorkspace } from './support.js'
import { useAiStore } from '../../src/stores/ai.js'

vi.mock('../../src/stores/workspace.js', async () => ({
  useWorkspaceStore: (await import('./support.js')).useTestWorkspace,
}))
vi.mock('../../src/services/aiClient.js', () => ({
  getCapabilities: async () => ({
    ok: true,
    value: { chat: false, generate: false },
  }),
}))

const mounted = []
const dialogMethods = ['showModal', 'close']
const originalDialogMethods = dialogMethods.map((name) =>
  Object.getOwnPropertyDescriptor(HTMLDialogElement.prototype, name),
)
beforeEach(() => {
  for (const name of dialogMethods)
    Object.defineProperty(HTMLDialogElement.prototype, name, {
      configurable: true,
      value: function () {
        this.open = name === 'showModal'
      },
    })
})
afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount()
  document.body.innerHTML = ''
  vi.restoreAllMocks()
  dialogMethods.forEach((name, index) => {
    if (originalDialogMethods[index])
      Object.defineProperty(
        HTMLDialogElement.prototype,
        name,
        originalDialogMethods[index],
      )
    else delete HTMLDialogElement.prototype[name]
  })
})

async function setup() {
  const pinia = createPinia()
  const wrapper = mount(
    defineComponent({
      components: { QuestionAiAssistant },
      setup() {
        return {
          assistant: ref(null),
          cardVisible: ref(true),
          questionId: ref('q-binary-01'),
          enabled: ref(true),
        }
      },
      template: `<button v-if="cardVisible" class="card-trigger"
        @click="assistant.open()">向 AI 提问</button>
        <QuestionAiAssistant ref="assistant" :question-id="questionId" :enabled="enabled" />`,
    }),
    { attachTo: document.body, global: { plugins: [pinia] } },
  )
  mounted.push(wrapper)
  await flushPromises()
  return {
    wrapper,
    assistant: wrapper.getComponent(QuestionAiAssistant),
    workspace: useTestWorkspace(pinia),
    ai: useAiStore(pinia),
  }
}
async function openFrom(wrapper, selector) {
  const trigger = wrapper.get(selector)
  trigger.element.focus()
  await trigger.trigger('click')
  await flushPromises()
  expect(document.activeElement).toBe(wrapper.get('textarea').element)
  expect(wrapper.get('dialog').element.open).toBe(true)
  return trigger.element
}
async function close(wrapper, method) {
  if (method === 'escape') await wrapper.get('dialog').trigger('cancel')
  else {
    const button = wrapper.get('dialog header button')
    button.element.focus()
    await button.trigger('click')
  }
  await flushPromises()
  expect(wrapper.get('dialog').element.open).toBe(false)
}

describe('G2-07 AI trigger focus (jsdom with dialog API adapters)', () => {
  for (const selector of ['button[aria-label="AI 助手"]', '.card-trigger']) {
    for (const method of ['button', 'escape']) {
      it(`restores ${selector} after ${method}, including repeated opens`, async () => {
        const { wrapper } = await setup()
        for (let index = 0; index < 3; index++) {
          const trigger = await openFrom(wrapper, selector)
          await close(wrapper, method)
          expect(document.activeElement).toBe(trigger)
        }
      })
    }
  }
  it('uses each current opener instead of the previous floating trigger', async () => {
    const { wrapper } = await setup()
    await openFrom(wrapper, 'button[aria-label="AI 助手"]')
    await close(wrapper, 'button')
    const card = await openFrom(wrapper, '.card-trigger')
    await close(wrapper, 'escape')
    expect(document.activeElement).toBe(card)
  })
  for (const change of [
    'question',
    'deletion',
    'import',
    'disabled',
    'unmount',
  ]) {
    it(`cancels and avoids the old trigger after ${change}`, async () => {
      const { wrapper, workspace, ai } = await setup()
      const trigger = await openFrom(wrapper, 'button[aria-label="AI 助手"]')
      const focus = vi.spyOn(trigger, 'focus')
      ai.availability.chat = true
      let finish
      vi.spyOn(ai, 'sendMessage').mockImplementation(
        () => new Promise((resolve) => (finish = resolve)),
      )
      const cancel = vi.spyOn(ai, 'cancel')
      await wrapper.get('textarea').setValue('测试取消')
      await wrapper.findAll('input[type="checkbox"]')[0].setValue(true)
      await wrapper.get('textarea').trigger('keydown', { key: 'Enter' })
      if (change === 'question') wrapper.vm.questionId = 'q-mastered-01'
      if (change === 'deletion')
        workspace.db.questions = workspace.db.questions.filter(
          (question) => question.id !== 'q-binary-01',
        )
      if (change === 'import') workspace.importEpoch++
      if (change === 'disabled') wrapper.vm.enabled = false
      if (change === 'unmount') wrapper.unmount()
      await flushPromises()
      expect(cancel).toHaveBeenCalled()
      expect(focus).not.toHaveBeenCalled()
      finish({ ok: false, error: { code: 'REQUEST_CANCELLED' } })
      await flushPromises()
      expect(focus).not.toHaveBeenCalled()
      expect(wrapper.text()).not.toContain('测试取消')
    })
  }
  for (const invalid of ['removed', 'hidden', 'disabled']) {
    it(`does not restore a ${invalid} card trigger`, async () => {
      const { wrapper } = await setup()
      const card = await openFrom(wrapper, '.card-trigger')
      if (invalid === 'removed') wrapper.vm.cardVisible = false
      if (invalid === 'hidden') card.style.display = 'none'
      if (invalid === 'disabled') card.disabled = true
      await flushPromises()
      const focus = vi.spyOn(card, 'focus')
      await close(wrapper, 'button')
      expect(focus).not.toHaveBeenCalled()
    })
  }
  it('keeps unconfigured input usable without fabricated replies', async () => {
    const { wrapper, ai } = await setup()
    await openFrom(wrapper, 'button[aria-label="AI 助手"]')
    await wrapper.get('textarea').setValue('我的问题')
    await wrapper.get('textarea').trigger('keydown', { key: 'Enter' })
    expect(wrapper.text()).toContain('AI服务尚未连接')
    expect(wrapper.get('textarea').element.value).toBe('我的问题')
    expect(ai.sessionsByQuestionId).toEqual({})
    await close(wrapper, 'escape')
  })
  it('cycles Tab in both directions inside the panel, skipping disabled and hidden controls', async () => {
    const { wrapper } = await setup()
    await openFrom(wrapper, 'button[aria-label="AI 助手"]')
    const closeButton = wrapper.get('dialog header button').element
    const lastCheckbox = wrapper.findAll('dialog input').at(-1).element
    const hiddenButton = wrapper.findAll('dialog .suggestions button')[0]
      .element
    hiddenButton.style.display = 'none'
    lastCheckbox.focus()
    const forward = new KeyboardEvent('keydown', {
      key: 'Tab',
      bubbles: true,
      cancelable: true,
    })
    lastCheckbox.dispatchEvent(forward)
    expect(forward.defaultPrevented).toBe(true)
    expect(document.activeElement).toBe(closeButton)
    const backward = new KeyboardEvent('keydown', {
      key: 'Tab',
      shiftKey: true,
      bubbles: true,
      cancelable: true,
    })
    closeButton.dispatchEvent(backward)
    expect(backward.defaultPrevented).toBe(true)
    expect(document.activeElement).toBe(lastCheckbox)
    closeButton.focus()
    for (let index = 0; index < 20; index++) {
      document.activeElement.dispatchEvent(
        new KeyboardEvent('keydown', {
          key: 'Tab',
          bubbles: true,
          cancelable: true,
        }),
      )
      expect(
        wrapper.get('dialog').element.contains(document.activeElement),
      ).toBe(true)
      expect(document.activeElement).not.toBe(hiddenButton)
      expect(document.activeElement.matches(':disabled')).toBe(false)
    }
    await close(wrapper, 'escape')
    expect(document.activeElement).toBe(
      wrapper.get('button[aria-label="AI 助手"]').element,
    )
  })
})
