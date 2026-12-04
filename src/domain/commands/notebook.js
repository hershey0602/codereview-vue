const textLimits = {
  rawStatement: 30000,
  description: 10000,
  sampleInput: 10000,
  sampleOutput: 10000,
  wrongCode: 20000,
  referenceCode: 20000,
  note: 10000,
}
const languages = ['javascript', 'python', 'java', 'cpp', 'other']
const difficulties = ['easy', 'medium', 'hard']
const collections = { course: 'courses', chapter: 'chapters', tag: 'tags' }
const directoryLabels = { course: '课程', chapter: '章节', tag: '标签' }
const imageBudget = Math.floor(3.5 * 1024 * 1024)
const length = (text) => [...text].length
const comparable = (text) => text.trim().toLowerCase()
const ok = (data, changedIds = [data.id]) => ({
  ok: true,
  value: { data, changedIds },
})
const fail = (code, message, fieldErrors) => ({
  ok: false,
  error: {
    code,
    message,
    retryable: false,
    ...(fieldErrors && { fieldErrors }),
  },
})
const missingQuestion = () => fail('NOT_FOUND', '这道错题不存在或已删除。')

export function isScreenshotUrl(url) {
  if (typeof url !== 'string' || url.length > imageBudget) return false
  const comma = url.indexOf(',')
  const encoded = url.slice(comma + 1)
  return (
    /^data:image\/(?:png|jpeg|webp);base64,$/i.test(url.slice(0, comma + 1)) &&
    encoded.length > 0 &&
    encoded.length % 4 === 0 &&
    /^[A-Za-z0-9+/]+={0,2}$/.test(encoded)
  )
}

function validImage(image, maxHeight) {
  return (
    image &&
    isScreenshotUrl(image.dataUrl) &&
    Number.isInteger(image.width) &&
    image.width > 0 &&
    image.width <= 1400 &&
    Number.isInteger(image.height) &&
    image.height > 0 &&
    image.height <= maxHeight
  )
}

export function validateNotebookInput(input, db) {
  const errors = {}
  const title = typeof input.title === 'string' ? input.title.trim() : ''
  if (!title || length(title) > 100) errors.title = '题目名称需为 1–100 字。'
  if (!db.chapters.some(({ id }) => id === input.chapterId))
    errors.chapterId = '请选择一个有效章节。'
  if (
    !Array.isArray(input.tagIds) ||
    input.tagIds.length > 10 ||
    new Set(input.tagIds).size !== input.tagIds.length ||
    input.tagIds.some((tagId) => !db.tags.some(({ id }) => id === tagId))
  )
    errors.tagIds = '请选择最多 10 个不同的有效标签。'
  if (!languages.includes(input.language)) errors.language = '请选择有效语言。'
  if (!difficulties.includes(input.difficulty))
    errors.difficulty = '请选择有效难度。'

  for (const [field, limit] of Object.entries(textLimits)) {
    if (typeof input[field] !== 'string' || length(input[field]) > limit)
      errors[field] = `请输入不超过 ${limit} 字的文本。`
  }
  if (
    !Array.isArray(input.images) ||
    input.images.length > 8 ||
    input.images.some(
      (image, index) =>
        !validImage(image, 5000) ||
        typeof image.id !== 'string' ||
        !image.id ||
        image.order !== index,
    ) ||
    new Set(input.images.map(({ id }) => id)).size !== input.images.length ||
    (input.mergedImage !== null &&
      (!input.images.length || !validImage(input.mergedImage, 24000)))
  ) {
    errors.images = '截图格式、数量、顺序或尺寸无效。'
  } else if (
    input.images.reduce((size, image) => size + image.dataUrl.length, 0) +
      (input.mergedImage?.dataUrl.length ?? 0) >
    imageBudget
  ) {
    errors.images = '截图占用空间过大，请减少截图后重试。'
  }

  if (
    !input.description?.trim?.() &&
    !input.images?.length &&
    !errors.description
  )
    errors.description = '请填写题目描述或添加截图。'
  return errors
}

function copyInput(input) {
  return {
    title: input.title.trim(),
    chapterId: input.chapterId,
    tagIds: [...input.tagIds],
    language: input.language,
    difficulty: input.difficulty,
    ...Object.fromEntries(
      Object.keys(textLimits).map((field) => [field, input[field]]),
    ),
    images: input.images.map(({ id, dataUrl, width, height, order }) => ({
      id,
      dataUrl,
      width,
      height,
      order,
    })),
    mergedImage: input.mergedImage && {
      dataUrl: input.mergedImage.dataUrl,
      width: input.mergedImage.width,
      height: input.mergedImage.height,
    },
  }
}

function validateInput(input, db) {
  const errors = validateNotebookInput(input ?? {}, db)
  if (Object.keys(errors).length)
    return fail('VALIDATION_ERROR', '请检查错题表单。', errors)
  return null
}

function createQuestion(draft, { input }, { today, now, nextId }) {
  const invalid = validateInput(input, draft)
  if (invalid) return invalid
  // today is the injected local calendar date. UTC arithmetic keeps the day independent of DST.
  const tomorrow = new Date(`${today}T00:00:00Z`)
  tomorrow.setUTCDate(tomorrow.getUTCDate() + 1)
  const question = {
    ...copyInput(input),
    id: nextId(),
    favorite: false,
    mastery: 'weak',
    nextReviewDate: tomorrow.toISOString().slice(0, 10),
    createdAt: now,
    updatedAt: now,
  }
  draft.questions.push(question)
  return ok(question)
}

function updateQuestion(draft, { questionId, input }, { now }) {
  const question = draft.questions.find(({ id }) => id === questionId)
  if (!question) return missingQuestion()
  const invalid = validateInput(input, draft)
  if (invalid) return invalid
  Object.assign(question, copyInput(input), { updatedAt: now })
  return ok(question)
}

function deleteQuestion(draft, { questionId }) {
  const index = draft.questions.findIndex(({ id }) => id === questionId)
  if (index === -1) return missingQuestion()
  const changed = [questionId]
  draft.questions.splice(index, 1)
  draft.reviewLogs = draft.reviewLogs.filter((log) => {
    if (log.questionId !== questionId) return true
    changed.push(log.id)
    return false
  })
  for (const log of draft.practiceLogs) {
    if (log.sourceQuestionId === questionId) {
      log.sourceQuestionId = null
      changed.push(log.id)
    }
  }
  return ok({ id: questionId }, changed)
}

function setFavorite(draft, { questionId, value }, { now }) {
  const question = draft.questions.find(({ id }) => id === questionId)
  if (!question) return missingQuestion()
  if (typeof value !== 'boolean')
    return fail('VALIDATION_ERROR', '收藏值无效。')
  if (question.favorite === value) return ok(question, [])
  Object.assign(question, { favorite: value, updatedAt: now })
  return ok(question)
}

function directory(draft, kind) {
  return Object.hasOwn(collections, kind) ? draft[collections[kind]] : null
}
function directoryName(kind, input) {
  const name = typeof input === 'string' ? input.trim() : ''
  const max = kind === 'tag' ? 30 : 40
  if (!name || length(name) > max) {
    const message = `名称需为 1–${max} 字。`
    return fail('VALIDATION_ERROR', message, { name: message })
  }
  return { ok: true, value: name }
}
function duplicateName(kind) {
  const message = `已存在同名${directoryLabels[kind]}。`
  return fail('DUPLICATE_NAME', message, { name: message })
}
function findName(items, kind, name, courseId, exceptId) {
  return items.find(
    (item) =>
      item.id !== exceptId &&
      comparable(item.name) === comparable(name) &&
      (kind !== 'chapter' || item.courseId === courseId),
  )
}

function createDirectory(
  draft,
  { kind, name: input, courseId, color },
  { now, nextId },
) {
  const items = directory(draft, kind)
  if (!items) return fail('VALIDATION_ERROR', '目录类别无效。')
  const name = directoryName(kind, input)
  if (!name.ok) return name
  if (kind === 'chapter' && !draft.courses.some(({ id }) => id === courseId))
    return fail('VALIDATION_ERROR', '请选择一个有效课程。', {
      courseId: '请选择一个有效课程。',
    })
  if (
    kind === 'course' &&
    (typeof color !== 'string' || !/^#[a-f\d]{6}$/i.test(color))
  )
    return fail('VALIDATION_ERROR', '请选择有效颜色。', {
      color: '请选择有效颜色。',
    })
  const duplicate = findName(items, kind, name.value, courseId)
  if (duplicate) return kind === 'tag' ? ok(duplicate, []) : duplicateName(kind)
  const item = { id: nextId(), name: name.value, createdAt: now }
  if (kind === 'course') item.color = color
  if (kind === 'chapter') item.courseId = courseId
  items.push(item)
  return ok(item)
}

function renameDirectory(draft, { kind, id, name: input }) {
  const items = directory(draft, kind)
  if (!items) return fail('VALIDATION_ERROR', '目录类别无效。')
  const item = items.find((entry) => entry.id === id)
  if (!item) return fail('NOT_FOUND', '目录项目不存在或已删除。')
  const name = directoryName(kind, input)
  if (!name.ok) return name
  if (findName(items, kind, name.value, item.courseId, id))
    return duplicateName(kind)
  if (item.name === name.value) return ok(item, [])
  item.name = name.value
  return ok(item)
}

function deleteDirectory(draft, { kind, id }) {
  const items = directory(draft, kind)
  if (!items) return fail('VALIDATION_ERROR', '目录类别无效。')
  const index = items.findIndex((item) => item.id === id)
  if (index === -1) return fail('NOT_FOUND', '目录项目不存在或已删除。')
  const referenced = {
    course: () => draft.chapters.some((chapter) => chapter.courseId === id),
    chapter: () =>
      [draft.questions, draft.exercises].some((list) =>
        list.some((item) => item.chapterId === id),
      ),
    tag: () =>
      [draft.questions, draft.exercises].some((list) =>
        list.some((item) => item.tagIds.includes(id)),
      ),
  }
  if (referenced[kind]())
    return fail(
      'REFERENCE_IN_USE',
      kind === 'course'
        ? '该课程仍有章节，请先清空章节。'
        : `该${directoryLabels[kind]}仍被错题或训练题引用，请先解除引用。`,
    )
  items.splice(index, 1)
  return ok({ id })
}

export const notebookCommands = {
  'notebook.createQuestion': createQuestion,
  'notebook.updateQuestion': updateQuestion,
  'notebook.deleteQuestion': deleteQuestion,
  'notebook.setFavorite': setFavorite,
  'directory.create': createDirectory,
  'directory.rename': renameDirectory,
  'directory.delete': deleteDirectory,
}
