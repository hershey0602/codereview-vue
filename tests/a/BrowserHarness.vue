<script setup>
// Test-only UI. It is not a production route and contains no storage fake.
import { nextTick, ref } from 'vue'
import SyntaxCodeEditor from '../../src/components/common/SyntaxCodeEditor.vue'
import ImageCapture from '../../src/components/editor/ImageCapture.vue'
import BaseDialog from '../../src/components/common/BaseDialog.vue'
import BackupDialog from '../../src/components/backup/BackupDialog.vue'
import {
  IMAGE_OPTIONS,
  readAndCompose,
  composeExisting,
} from '../../src/media/imageComposer.js'
const code = ref(
    'const answer = "<script>alert(1)</scr' + 'ipt>";\nconsole.log(answer);\n',
  ),
  language = ref('javascript'),
  images = ref([]),
  merged = ref(null),
  busy = ref(false),
  error = ref(null),
  dialogOpen = ref(false),
  results = ref([])
const backupOpen = ref(false),
  backupPreview = ref(null),
  selectedBackup = ref(''),
  backupFixture = ref(),
  backupResult = ref('')
function showBackupPreview() {
  backupPreview.value = {
    previewId: 'test-preview-A',
    expectedRevision: 0,
    schemaVersion: 4,
    counts: {
      courses: 0,
      chapters: 0,
      tags: 0,
      questions: 0,
      reviewLogs: 0,
      exercises: 0,
      practiceLogs: 0,
    },
    warnings: [],
    excludedLegacyRecords: [],
  }
  selectedBackup.value = ''
  backupOpen.value = true
}
function selectBackup(file) {
  selectedBackup.value = file.name
  backupPreview.value = null
}
async function runBackupRegression() {
  showBackupPreview()
  await nextTick()
  const hadPreview =
    backupFixture.value.textContent.includes('确认覆盖当前数据')
  const picker = backupFixture.value.querySelector('input[type=file]')
  const transfer = new DataTransfer()
  transfer.items.add(
    new File([new Uint8Array(5 * 1024 * 1024 + 1)], 'B-oversized.json', {
      type: 'application/json',
    }),
  )
  picker.files = transfer.files
  picker.dispatchEvent(new Event('change', { bubbles: true }))
  await nextTick()
  const cleared = !backupFixture.value.textContent.includes('确认覆盖当前数据')
  backupResult.value =
    hadPreview && cleared && selectedBackup.value === 'B-oversized.json'
      ? 'PASS：超限文件选择事件已到达父组件，旧预览确认按钮已移除'
      : 'FAIL：旧预览未失效'
  backupOpen.value = false
}
let controller,
  task = 0
async function editImages(action) {
  const current = ++task
  controller?.abort()
  controller = new AbortController()
  busy.value = true
  error.value = null
  try {
    const result = await action(controller.signal)
    if (current !== task) return
    if (result.ok) {
      images.value = result.value.images
      merged.value = result.value.mergedImage
    } else error.value = result.error
  } finally {
    if (current === task) busy.value = false
  }
}
function add(files) {
  editImages(async (signal) => {
    const added = await readAndCompose(files, IMAGE_OPTIONS, signal)
    if (!added.ok) return added
    const next = [...images.value, ...added.value.images].map(
      (image, order) => ({ ...image, order }),
    )
    const output = await composeExisting(next, signal)
    return output.ok
      ? { ok: true, value: { images: next, mergedImage: output.value } }
      : output
  })
}
function reorder({ id, toIndex }) {
  return editImages(async (signal) => {
    const next = [...images.value],
      index = next.findIndex((image) => image.id === id)
    next.splice(toIndex, 0, next.splice(index, 1)[0])
    const normalized = next.map((image, order) => ({ ...image, order }))
    const output = await composeExisting(normalized, signal)
    return output.ok
      ? { ok: true, value: { images: normalized, mergedImage: output.value } }
      : output
  })
}
function remove(id) {
  return editImages(async (signal) => {
    const next = images.value
      .filter((image) => image.id !== id)
      .map((image, order) => ({ ...image, order }))
    const output = await composeExisting(next, signal)
    return output.ok
      ? { ok: true, value: { images: next, mergedImage: output.value } }
      : output
  })
}
async function makeFile(color, width, height) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  context.fillStyle = color
  context.fillRect(0, 0, width, height)
  const blob = await new Promise((resolve) =>
    canvas.toBlob(resolve, 'image/png'),
  )
  return new File([blob], color + '.png', { type: 'image/png' })
}
async function pixel(url) {
  const image = await new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = reject
    image.src = url
  })
  const canvas = document.createElement('canvas')
  canvas.width = image.naturalWidth
  canvas.height = image.naturalHeight
  const context = canvas.getContext('2d')
  context.drawImage(image, 0, 0)
  return {
    width: canvas.width,
    height: canvas.height,
    first: Array.from(context.getImageData(1, 1, 1, 1).data),
  }
}
async function run() {
  results.value = []
  const record = (name, pass) => results.value.push({ name, pass })
  const files = [await makeFile('red', 40, 20), await makeFile('blue', 80, 40)]
  const result = await readAndCompose(
    files,
    IMAGE_OPTIONS,
    new AbortController().signal,
  )
  record(
    '真实 PNG 解码及 JPEG 转换',
    result.ok &&
      result.value.images.every((image) =>
        image.dataUrl.startsWith('data:image/jpeg;base64,'),
      ),
  )
  if (result.ok) {
    images.value = result.value.images
    merged.value = result.value.mergedImage
    const original = await pixel(merged.value.dataUrl)
    record(
      '等比纵向拼接 80 × 80，顶部红色',
      original.width === 80 &&
        original.height === 80 &&
        original.first[0] > 200 &&
        original.first[2] < 30,
    )
    await reorder({ id: images.value[1].id, toIndex: 0 })
    const reversed = await pixel(merged.value.dataUrl)
    record('重排后顶部蓝色', reversed.first[2] > 200 && reversed.first[0] < 30)
    await remove(images.value[1].id)
    record(
      '删除后拼接重算',
      images.value.length === 1 && merged.value.height === 40,
    )
  }
  const invalid = await readAndCompose(
    [new File(['not an image'], 'invalid.png', { type: 'image/png' })],
    IMAGE_OPTIONS,
  )
  record(
    '损坏图片明确失败',
    !invalid.ok && invalid.error.code === 'IMAGE_INVALID',
  )
  const aborted = new AbortController(),
    pending = readAndCompose(files, IMAGE_OPTIONS, aborted.signal)
  aborted.abort()
  const cancelled = await pending
  record(
    '进行中取消不返回晚到成功',
    !cancelled.ok && cancelled.error.code === 'REQUEST_CANCELLED',
  )
  const tall = await readAndCompose(
    [await makeFile('red', 4, 5000), await makeFile('blue', 1400, 2)],
    IMAGE_OPTIONS,
  )
  record(
    '拼接超高在创建画布前拒绝',
    !tall.ok && tall.error.code === 'IMAGE_TOO_LARGE',
  )
  const limited = await readAndCompose(files, {
    ...IMAGE_OPTIONS,
    maxStoredChars: 1,
  })
  record(
    '总字符超限拒绝',
    !limited.ok && limited.error.code === 'IMAGE_TOO_LARGE',
  )
}
</script>
<template>
  <main class="harness">
    <h1 tabindex="-1">A 组件真实浏览器验收</h1>
    <p>测试专用页面；数据为测试用例，不代表真实学习记录。</p>
    <section class="card">
      <label
        >编程语言<select v-model="language">
          <option
            v-for="item in ['javascript', 'python', 'java', 'cpp', 'other']"
            :key="item"
          >
            {{ item }}
          </option>
        </select></label
      ><SyntaxCodeEditor v-model="code" :language="language" label="测试代码" />
      <p>
        原文字符数：<output id="code-length">{{ code.length }}</output>
      </p>
      <pre id="source-output">{{ JSON.stringify(code) }}</pre>
    </section>
    <section class="card">
      <button type="button" class="btn" :disabled="busy" @click="run">
        运行真实图片检查
      </button>
      <ul id="image-results">
        <li v-for="result in results" :key="result.name">
          {{ result.pass ? 'PASS' : 'FAIL' }} {{ result.name }}
        </li>
      </ul>
      <ImageCapture
        :images="images"
        :merged-image="merged"
        :busy="busy"
        :error="error"
        @add-files="add"
        @move="reorder"
        @remove="remove"
      />
    </section>
    <section ref="backupFixture" class="card">
      <p>备份组件隔离回归：预览为测试夹具；不调用导入服务或写库。</p>
      <button type="button" class="btn" @click="runBackupRegression">
        运行超限文件选择回归
      </button>
      <output id="backup-regression-result">{{ backupResult }}</output>
      <button type="button" class="btn" @click="showBackupPreview">
        打开备份预览回归测试
      </button>
      <output id="selected-backup">{{ selectedBackup }}</output>
      <BackupDialog
        v-model="backupOpen"
        :preview="backupPreview"
        @select-file="selectBackup"
      />
    </section>
    <button type="button" class="btn" @click="dialogOpen = true">
      打开焦点测试弹窗</button
    ><BaseDialog v-model="dialogOpen" title="键盘与焦点测试"
      ><label>弹窗输入<input aria-label="弹窗输入" /></label
      ><button type="button" @click="dialogOpen = false">
        完成
      </button></BaseDialog
    >
  </main>
</template>
<style scoped>
.harness {
  max-width: 1000px;
  margin: auto;
  padding: 24px 16px;
}
.harness select {
  margin-left: 12px;
}
#source-output {
  max-height: 120px;
  overflow: auto;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
#image-results {
  font-size: 14px;
}
</style>
