// Owner D. schema4 structural validation and shared Result helpers.
import {
  DIFFICULTIES,
  ERROR_CODES,
  LANGUAGES,
  LIMITS,
  MASTERY,
  PRACTICE_RATINGS,
  REVIEW_RATINGS,
  SCHEMA_VERSION,
  SOURCE_TYPES,
} from './constants.js'
import { isStamp, isValidDay } from './dates.js'

const RETRYABLE = new Set([
  ERROR_CODES.STORAGE_FULL,
  ERROR_CODES.STORAGE_UNAVAILABLE,
  ERROR_CODES.INTERNAL_ERROR,
])
const DATA_URL = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/
const COLOR = /^#[0-9a-fA-F]{6}$/

export function ok(value) {
  return { ok: true, value }
}

export function fail(code, message, options = {}) {
  const error = { code, message, retryable: RETRYABLE.has(code) }
  if (options.fieldErrors) error.fieldErrors = options.fieldErrors
  return { ok: false, error }
}

export function deepClone(value) {
  // JSON clone also detaches Pinia reactive proxies, which structuredClone cannot copy.
  return JSON.parse(JSON.stringify(value))
}

export function stableStringify(value) {
  if (value === null || typeof value !== 'object') return JSON.stringify(value)
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`
  return `{${Object.keys(value)
    .sort()
    .map((key) => `${JSON.stringify(key)}:${stableStringify(value[key])}`)
    .join(',')}}`
}

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function chars(value) {
  return Array.from(value).length
}

function checkKeys(value, allowed, path, errors) {
  for (const key of Object.keys(value)) {
    if (!allowed.includes(key)) errors[`${path}.${key}`] = '不支持的字段'
  }
}

function readText(value, path, errors, options = {}) {
  const {
    max = LIMITS.text,
    required = false,
    min = 0,
    preserveWhitespace = false,
  } = options
  if (typeof value !== 'string') {
    errors[path] = '必须是字符串'
    return null
  }
  const length = chars(value)
  // trim() decides only whether a required field is entirely blank. Content
  // fields opt into preserving their exact indentation and trailing newline.
  if (required && value.trim().length === 0) {
    errors[path] = '不能为空'
    return null
  }
  if (length < min || length > max) {
    errors[path] = `长度需在 ${min}–${max} 字之间`
    return null
  }
  if (!preserveWhitespace && value !== value.trim()) {
    errors[path] = '首尾不能有空白'
    return null
  }
  return value
}

function readRawText(value, path, errors, options = {}) {
  return readText(value, path, errors, {
    ...options,
    preserveWhitespace: true,
  })
}

function readEnum(value, allowed, path, errors) {
  if (!allowed.includes(value)) {
    errors[path] = `必须是 ${allowed.join(' / ')} 之一`
    return null
  }
  return value
}

function readId(value, path, errors) {
  if (
    typeof value !== 'string' ||
    value.trim() === '' ||
    chars(value) > LIMITS.id
  ) {
    errors[path] = '必须是非空 ID'
    return null
  }
  return value
}

function readIds(value, path, errors, max = LIMITS.maxTags) {
  if (!Array.isArray(value) || value.length > max) {
    errors[path] = `最多 ${max} 项`
    return null
  }
  const result = []
  for (let i = 0; i < value.length; i++) {
    const id = readId(value[i], `${path}[${i}]`, errors)
    if (id && result.includes(id)) errors[`${path}[${i}]`] = 'ID 重复'
    if (id) result.push(id)
  }
  return result
}

const MAX_IMAGE_CHARS = 8 * 1024 * 1024

function readImageDataUrl(value, path, errors) {
  if (typeof value !== 'string') {
    errors[path] = '图片必须是 data URL'
    return null
  }
  const match = DATA_URL.exec(value)
  if (!match) {
    errors[path] = '仅支持 png/jpeg/webp 的合法 base64 图片'
    return null
  }
  // match[1] is the MIME subtype; match[2] is the actual base64 payload.
  // Check the body length and canonical '=' padding rather than the MIME name.
  const encoded = match[2]
  const padding = encoded.endsWith('==') ? 2 : encoded.endsWith('=') ? 1 : 0
  const body = padding ? encoded.slice(0, -padding) : encoded
  const canonicalPadding =
    (padding === 0 && body.length % 4 === 0) ||
    (padding === 1 && body.length % 4 === 3) ||
    (padding === 2 && body.length % 4 === 2)
  if (
    encoded.length === 0 ||
    encoded.length % 4 !== 0 ||
    !canonicalPadding ||
    !/^[A-Za-z0-9+/]+$/.test(body) ||
    chars(value) > MAX_IMAGE_CHARS
  ) {
    errors[path] = '仅支持 png/jpeg/webp 的合法 base64 图片'
    return null
  }
  return value
}

function readScreenshot(value, path, errors) {
  if (!isObject(value)) {
    errors[path] = '截图结构无效'
    return null
  }
  checkKeys(value, ['id', 'dataUrl', 'width', 'height', 'order'], path, errors)
  const id = readId(value.id, `${path}.id`, errors)
  const dataUrl = readImageDataUrl(value.dataUrl, `${path}.dataUrl`, errors)
  const width = value.width,
    height = value.height,
    order = value.order
  if (!Number.isInteger(width) || width <= 0)
    errors[`${path}.width`] = '必须为正整数'
  if (!Number.isInteger(height) || height <= 0)
    errors[`${path}.height`] = '必须为正整数'
  if (!Number.isInteger(order) || order < 0)
    errors[`${path}.order`] = '必须为非负整数'
  if (errors[path]) return null
  return { id, dataUrl, width, height, order }
}

function readMergedImage(value, path, errors) {
  if (value === null) return null
  if (!isObject(value)) {
    errors[path] = '合并图片必须为 null 或对象'
    return null
  }
  checkKeys(value, ['dataUrl', 'width', 'height'], path, errors)
  const dataUrl = readImageDataUrl(value.dataUrl, `${path}.dataUrl`, errors)
  if (!Number.isInteger(value.width) || value.width <= 0)
    errors[`${path}.width`] = '必须为正整数'
  if (!Number.isInteger(value.height) || value.height <= 0)
    errors[`${path}.height`] = '必须为正整数'
  return errors[path]
    ? null
    : { dataUrl, width: value.width, height: value.height }
}

function readQuestionInput(
  input,
  db,
  path,
  errors,
  allowedKeys = QUESTION_INPUT_KEYS,
) {
  if (!isObject(input)) {
    errors[path] = '题目结构无效'
    return null
  }
  checkKeys(input, allowedKeys, path, errors)
  const title = readText(input.title, `${path}.title`, errors, {
    max: LIMITS.title,
    required: true,
    preserveWhitespace: true,
  })
  const chapterId = readId(input.chapterId, `${path}.chapterId`, errors)
  if (
    chapterId &&
    !db.chapters.some((chapter) => chapter && chapter.id === chapterId)
  )
    errors[`${path}.chapterId`] = '章节不存在'
  const tagIds = readIds(input.tagIds, `${path}.tagIds`, errors)
  if (
    tagIds &&
    !tagIds.every((id) => db.tags.some((tag) => tag && tag.id === id))
  )
    errors[`${path}.tagIds`] = '存在未知标签'
  const language = readEnum(
    input.language,
    LANGUAGES,
    `${path}.language`,
    errors,
  )
  const difficulty = readEnum(
    input.difficulty,
    DIFFICULTIES,
    `${path}.difficulty`,
    errors,
  )
  const rawStatement = readRawText(
    input.rawStatement,
    `${path}.rawStatement`,
    errors,
    {
      max: LIMITS.rawStatement,
    },
  )
  const description = readRawText(
    input.description,
    `${path}.description`,
    errors,
    {
      max: LIMITS.text,
    },
  )
  const sampleInput = readRawText(
    input.sampleInput,
    `${path}.sampleInput`,
    errors,
    {
      max: LIMITS.text,
    },
  )
  const sampleOutput = readRawText(
    input.sampleOutput,
    `${path}.sampleOutput`,
    errors,
    {
      max: LIMITS.text,
    },
  )
  const wrongCode = readRawText(input.wrongCode, `${path}.wrongCode`, errors, {
    max: LIMITS.code,
  })
  const referenceCode = readRawText(
    input.referenceCode,
    `${path}.referenceCode`,
    errors,
    {
      max: LIMITS.code,
    },
  )
  const note = readRawText(input.note, `${path}.note`, errors, {
    max: LIMITS.note,
  })
  let images = null
  if (!Array.isArray(input.images) || input.images.length > LIMITS.maxImages)
    errors[`${path}.images`] = `最多 ${LIMITS.maxImages} 张截图`
  else {
    images = input.images.map((image, index) =>
      readScreenshot(image, `${path}.images[${index}]`, errors),
    )
    images.forEach((image, index) => {
      if (image && image.order !== index)
        errors[`${path}.images[${index}].order`] = '截图序号必须从 0 连续'
    })
  }
  const mergedImage = readMergedImage(
    input.mergedImage,
    `${path}.mergedImage`,
    errors,
  )
  if (description !== null && description.trim() === '' && !images?.length)
    errors[`${path}.description`] = '题面文字或截图至少填写一项'
  return {
    title,
    chapterId,
    tagIds,
    language,
    difficulty,
    rawStatement,
    description,
    sampleInput,
    sampleOutput,
    images,
    mergedImage,
    wrongCode,
    referenceCode,
    note,
  }
}

/** @param {unknown} input @param {import('./contracts').Database} db */
export function validateQuestionInput(input, db) {
  const errors = {}
  const value = readQuestionInput(input, db, 'input', errors)
  const message = Object.keys(errors)[0]
    ? `${Object.keys(errors)[0]} 校验失败`
    : '题目输入无效'
  if (Object.keys(errors).length)
    return fail(ERROR_CODES.VALIDATION_ERROR, message, { fieldErrors: errors })
  return ok(value)
}

const QUESTION_INPUT_KEYS = [
  'title',
  'chapterId',
  'tagIds',
  'language',
  'difficulty',
  'rawStatement',
  'description',
  'sampleInput',
  'sampleOutput',
  'images',
  'mergedImage',
  'wrongCode',
  'referenceCode',
  'note',
]
const QUESTION_KEYS = [
  ...QUESTION_INPUT_KEYS,
  'id',
  'favorite',
  'mastery',
  'nextReviewDate',
  'createdAt',
  'updatedAt',
]

function validateQuestion(value, db, path, errors) {
  if (!isObject(value)) {
    errors[path] = '题目结构无效'
    return null
  }
  const input = readQuestionInput(value, db, path, errors, QUESTION_KEYS)
  const id = readId(value.id, `${path}.id`, errors)
  if (typeof value.favorite !== 'boolean')
    errors[`${path}.favorite`] = '必须是布尔值'
  const mastery = readEnum(value.mastery, MASTERY, `${path}.mastery`, errors)
  const date = value.nextReviewDate
  if (mastery === 'mastered' && date !== null)
    errors[`${path}.nextReviewDate`] = '已掌握题的复习日期必须为 null'
  if (mastery && mastery !== 'mastered' && !isValidDay(date))
    errors[`${path}.nextReviewDate`] = '必须是合法本地日期'
  if (!isStamp(value.createdAt) || !isStamp(value.updatedAt))
    errors[`${path}.createdAt`] = '时间戳必须为 ISO UTC'
  return errors[path]
    ? null
    : {
        ...input,
        id,
        favorite: value.favorite,
        mastery,
        nextReviewDate: date,
        createdAt: value.createdAt,
        updatedAt: value.updatedAt,
      }
}

function validateCourse(value, path, errors) {
  if (!isObject(value)) {
    errors[path] = '课程结构无效'
    return null
  }
  checkKeys(value, ['id', 'name', 'color', 'createdAt'], path, errors)
  const id = readId(value.id, `${path}.id`, errors)
  const name = readText(value.name, `${path}.name`, errors, {
    max: LIMITS.name,
    required: true,
    preserveWhitespace: true,
  })
  if (typeof value.color !== 'string' || !COLOR.test(value.color))
    errors[`${path}.color`] = '必须是 #RRGGBB'
  if (!isStamp(value.createdAt)) errors[`${path}.createdAt`] = '时间戳无效'
  return errors[path]
    ? null
    : { id, name, color: value.color, createdAt: value.createdAt }
}

function validateChapter(value, path, errors) {
  if (!isObject(value)) {
    errors[path] = '章节结构无效'
    return null
  }
  checkKeys(value, ['id', 'courseId', 'name', 'createdAt'], path, errors)
  const id = readId(value.id, `${path}.id`, errors)
  const courseId = readId(value.courseId, `${path}.courseId`, errors)
  const name = readText(value.name, `${path}.name`, errors, {
    max: LIMITS.name,
    required: true,
    preserveWhitespace: true,
  })
  if (!isStamp(value.createdAt)) errors[`${path}.createdAt`] = '时间戳无效'
  return errors[path]
    ? null
    : { id, courseId, name, createdAt: value.createdAt }
}

function validateTag(value, path, errors) {
  if (!isObject(value)) {
    errors[path] = '标签结构无效'
    return null
  }
  checkKeys(value, ['id', 'name', 'createdAt'], path, errors)
  const id = readId(value.id, `${path}.id`, errors)
  const name = readText(value.name, `${path}.name`, errors, {
    max: LIMITS.tagName,
    required: true,
    preserveWhitespace: true,
  })
  if (!isStamp(value.createdAt)) errors[`${path}.createdAt`] = '时间戳无效'
  return errors[path] ? null : { id, name, createdAt: value.createdAt }
}

function validateReviewLog(value, path, errors) {
  const allowed = [
    'id',
    'sessionId',
    'questionId',
    'reviewedAt',
    'rating',
    'answerCode',
    'nextReviewDate',
    'tagIdsSnapshot',
    'chapterIdSnapshot',
    'courseIdSnapshot',
    'questionTitleSnapshot',
  ]
  if (!isObject(value)) {
    errors[path] = '复习记录结构无效'
    return null
  }
  checkKeys(value, allowed, path, errors)
  const id = readId(value.id, `${path}.id`, errors)
  const sessionId = readId(value.sessionId, `${path}.sessionId`, errors)
  const questionId = readId(value.questionId, `${path}.questionId`, errors)
  const rating = readEnum(
    value.rating,
    REVIEW_RATINGS,
    `${path}.rating`,
    errors,
  )
  const answerCode = readRawText(
    value.answerCode,
    `${path}.answerCode`,
    errors,
    {
      max: LIMITS.code,
      required: true,
    },
  )
  const date = value.nextReviewDate
  if (rating === 'mastered' && date !== null)
    errors[`${path}.nextReviewDate`] = '已掌握复习记录的日期必须为 null'
  if (rating && rating !== 'mastered' && !isValidDay(date))
    errors[`${path}.nextReviewDate`] = '必须是合法本地日期'
  if (!isStamp(value.reviewedAt)) errors[`${path}.reviewedAt`] = '时间戳无效'
  const tagIdsSnapshot = readIds(
    value.tagIdsSnapshot,
    `${path}.tagIdsSnapshot`,
    errors,
  )
  const chapterIdSnapshot = readId(
    value.chapterIdSnapshot,
    `${path}.chapterIdSnapshot`,
    errors,
  )
  const courseIdSnapshot = readId(
    value.courseIdSnapshot,
    `${path}.courseIdSnapshot`,
    errors,
  )
  readRawText(
    value.questionTitleSnapshot,
    `${path}.questionTitleSnapshot`,
    errors,
    {
      max: LIMITS.title,
    },
  )
  return errors[path]
    ? null
    : {
        id,
        sessionId,
        questionId,
        reviewedAt: value.reviewedAt,
        rating,
        answerCode,
        nextReviewDate: date,
        tagIdsSnapshot,
        chapterIdSnapshot,
        courseIdSnapshot,
        questionTitleSnapshot: value.questionTitleSnapshot,
      }
}

export const EXERCISE_KEYS = [
  'id',
  'title',
  'chapterId',
  'tagIds',
  'language',
  'difficulty',
  'description',
  'sampleInput',
  'sampleOutput',
  'referenceCode',
  'explanation',
  'sourceType',
  'sourceRef',
  'verified',
  'createdAt',
]

export function validateExercise(value, options = {}) {
  const errors = {},
    path = options.path ?? 'exercise'
  if (!isObject(value))
    return fail(ERROR_CODES.VALIDATION_ERROR, '训练题结构无效')
  checkKeys(value, EXERCISE_KEYS, path, errors)
  for (const forbidden of ['type', 'options', 'correctOptionId', 'isCorrect'])
    if (Object.hasOwn(value, forbidden))
      errors[`${path}.${forbidden}`] = '不允许选择题字段'
  const id = readId(value.id, `${path}.id`, errors)
  const title = readText(value.title, `${path}.title`, errors, {
    max: LIMITS.title,
    required: true,
    preserveWhitespace: true,
  })
  const chapterId =
    value.chapterId === null
      ? null
      : readId(value.chapterId, `${path}.chapterId`, errors)
  if (
    chapterId &&
    options.catalog &&
    !options.catalog.chapters.some((c) => c && c.id === chapterId)
  )
    errors[`${path}.chapterId`] = '章节不存在'
  const tagIds = readIds(value.tagIds, `${path}.tagIds`, errors)
  if (tagIds && tagIds.length === 0)
    errors[`${path}.tagIds`] = '至少需要一个标签'
  if (
    tagIds &&
    options.catalog &&
    !tagIds.every((id) =>
      options.catalog.tags.some((tag) => tag && tag.id === id),
    )
  )
    errors[`${path}.tagIds`] = '存在未知标签'
  const language = readEnum(
    value.language,
    LANGUAGES,
    `${path}.language`,
    errors,
  )
  const difficulty = readEnum(
    value.difficulty,
    DIFFICULTIES,
    `${path}.difficulty`,
    errors,
  )
  const description = readRawText(
    value.description,
    `${path}.description`,
    errors,
    {
      max: LIMITS.text,
      required: true,
    },
  )
  const sampleInput = readRawText(
    value.sampleInput,
    `${path}.sampleInput`,
    errors,
    { max: LIMITS.text },
  )
  const sampleOutput = readRawText(
    value.sampleOutput,
    `${path}.sampleOutput`,
    errors,
    { max: LIMITS.text },
  )
  const referenceCode = readRawText(
    value.referenceCode,
    `${path}.referenceCode`,
    errors,
    {
      max: LIMITS.code,
      required: true,
    },
  )
  const explanation = readRawText(
    value.explanation,
    `${path}.explanation`,
    errors,
    {
      max: LIMITS.explanation,
    },
  )
  const sourceType = readEnum(
    value.sourceType,
    SOURCE_TYPES,
    `${path}.sourceType`,
    errors,
  )
  const sourceRef = readText(value.sourceRef, `${path}.sourceRef`, errors, {
    max: LIMITS.text,
    required: true,
  })
  if (typeof value.verified !== 'boolean')
    errors[`${path}.verified`] = '必须是布尔值'
  if (!isStamp(value.createdAt)) errors[`${path}.createdAt`] = '时间戳无效'
  if (Object.keys(errors).length)
    return fail(ERROR_CODES.VALIDATION_ERROR, `${path} 校验失败`, {
      fieldErrors: errors,
    })
  return ok({
    id,
    title,
    chapterId,
    tagIds,
    language,
    difficulty,
    description,
    sampleInput,
    sampleOutput,
    referenceCode,
    explanation,
    sourceType,
    sourceRef,
    verified: value.verified,
    createdAt: value.createdAt,
  })
}

function validatePracticeLog(value, path, errors) {
  const allowed = [
    'id',
    'attemptId',
    'sessionId',
    'exerciseId',
    'sourceQuestionId',
    'submittedCode',
    'selfRating',
    'isCorrect',
    'answeredAt',
    'tagIdsSnapshot',
    'chapterIdSnapshot',
    'courseIdSnapshot',
    'exerciseSnapshot',
  ]
  if (!isObject(value)) {
    errors[path] = '训练记录结构无效'
    return null
  }
  checkKeys(value, allowed, path, errors)
  const id = readId(value.id, `${path}.id`, errors)
  const attemptId = readId(value.attemptId, `${path}.attemptId`, errors)
  const sessionId = readId(value.sessionId, `${path}.sessionId`, errors)
  const exerciseId = readId(value.exerciseId, `${path}.exerciseId`, errors)
  const sourceQuestionId =
    value.sourceQuestionId === null
      ? null
      : readId(value.sourceQuestionId, `${path}.sourceQuestionId`, errors)
  const submittedCode = readRawText(
    value.submittedCode,
    `${path}.submittedCode`,
    errors,
    {
      max: LIMITS.code,
      required: true,
    },
  )
  const selfRating = readEnum(
    value.selfRating,
    PRACTICE_RATINGS,
    `${path}.selfRating`,
    errors,
  )
  if (value.isCorrect !== null)
    errors[`${path}.isCorrect`] = '必须为 null，训练不判定正误'
  if (!isStamp(value.answeredAt)) errors[`${path}.answeredAt`] = '时间戳无效'
  const tagIdsSnapshot = readIds(
    value.tagIdsSnapshot,
    `${path}.tagIdsSnapshot`,
    errors,
  )
  if (value.chapterIdSnapshot !== null)
    readId(value.chapterIdSnapshot, `${path}.chapterIdSnapshot`, errors)
  if (value.courseIdSnapshot !== null)
    readId(value.courseIdSnapshot, `${path}.courseIdSnapshot`, errors)
  const snapshot = validateExercise(value.exerciseSnapshot, {
    path: `${path}.exerciseSnapshot`,
  })
  if (!snapshot.ok) errors[`${path}.exerciseSnapshot`] = '历史题快照无效'
  return errors[path]
    ? null
    : {
        id,
        attemptId,
        sessionId,
        exerciseId,
        sourceQuestionId,
        submittedCode,
        selfRating,
        isCorrect: null,
        answeredAt: value.answeredAt,
        tagIdsSnapshot,
        chapterIdSnapshot: value.chapterIdSnapshot,
        courseIdSnapshot: value.courseIdSnapshot,
        exerciseSnapshot: snapshot.value,
      }
}

/** @param {unknown} input */
export function validateDatabase(input) {
  if (!isObject(input))
    return fail(ERROR_CODES.CORRUPTED_DATA, '数据库必须是 JSON 对象')
  if (!Object.hasOwn(input, 'schemaVersion'))
    return fail(ERROR_CODES.CORRUPTED_DATA, '缺少 schemaVersion')
  if (input.schemaVersion !== SCHEMA_VERSION)
    return fail(
      ERROR_CODES.VERSION_UNSUPPORTED,
      `不支持的数据版本：${input.schemaVersion}`,
    )
  const errors = {}
  if (!Number.isSafeInteger(input.revision) || input.revision < 0)
    errors.revision = 'revision 必须为非负整数'
  const collections = [
    'courses',
    'chapters',
    'tags',
    'questions',
    'reviewLogs',
    'exercises',
    'practiceLogs',
  ]
  for (const key of collections)
    if (!Array.isArray(input[key])) errors[key] = '必须是数组'
  if (!isObject(input.settings)) errors.settings = '缺少 settings'
  if (Object.keys(errors).length)
    return fail(ERROR_CODES.VALIDATION_ERROR, '数据库结构无效', {
      fieldErrors: errors,
    })

  const seen = new Set()
  const claim = (id, path) => {
    if (!id) return
    if (seen.has(id)) errors[path] = 'ID 重复'
    seen.add(id)
  }
  const courses = input.courses.map((c, i) => {
    const value = validateCourse(c, `courses[${i}]`, errors)
    claim(value?.id, `courses[${i}].id`)
    return value
  })
  const chapters = input.chapters.map((c, i) => {
    const value = validateChapter(c, `chapters[${i}]`, errors)
    claim(value?.id, `chapters[${i}].id`)
    return value
  })
  const tags = input.tags.map((t, i) => {
    const value = validateTag(t, `tags[${i}]`, errors)
    claim(value?.id, `tags[${i}].id`)
    return value
  })
  // Invalid base-directory entries must not reach chapter/tag .some() lookups.
  if (
    courses.some((item) => !item) ||
    chapters.some((item) => !item) ||
    tags.some((item) => !item) ||
    Object.keys(errors).length
  )
    return fail(ERROR_CODES.VALIDATION_ERROR, '基础目录校验失败', {
      fieldErrors: errors,
    })

  const names = (list, collection) => {
    const seenNames = new Set()
    list.forEach((item, i) => {
      const normalized = item.name.trim().toLowerCase()
      if (seenNames.has(normalized))
        errors[`${collection}[${i}].name`] = '名称重复'
      seenNames.add(normalized)
    })
  }
  names(courses, 'courses')
  names(tags, 'tags')
  const courseIds = new Set(courses.map((course) => course.id))
  chapters.forEach((chapter, i) => {
    const key = `${chapter.courseId}\u0000${chapter.name.trim().toLowerCase()}`
    if (!courseIds.has(chapter.courseId))
      errors[`chapters[${i}].courseId`] = '课程不存在'
    const duplicate = chapters.findIndex(
      (other, j) =>
        j !== i &&
        `${other.courseId}\u0000${other.name.trim().toLowerCase()}` === key,
    )
    if (duplicate >= 0 && duplicate < i)
      errors[`chapters[${i}].name`] = '同课程名称重复'
  })
  if (Object.keys(errors).length)
    return fail(ERROR_CODES.VALIDATION_ERROR, '基础目录引用校验失败', {
      fieldErrors: errors,
    })

  const dbRefs = { chapters, tags }
  const questions = input.questions.map((q, i) => {
    const value = validateQuestion(q, dbRefs, `questions[${i}]`, errors)
    claim(value?.id, `questions[${i}].id`)
    if (value)
      for (const image of value.images ?? [])
        claim(image.id, `questions[${i}].images`)
    return value
  })
  const questionIds = new Set(questions.filter(Boolean).map((q) => q.id))
  const reviewLogs = input.reviewLogs.map((log, i) => {
    const value = validateReviewLog(log, `reviewLogs[${i}]`, errors)
    claim(value?.id, `reviewLogs[${i}].id`)
    if (value && !questionIds.has(value.questionId))
      errors[`reviewLogs[${i}].questionId`] = '当前题目不存在'
    return value
  })
  const logPairs = new Set()
  reviewLogs.forEach((log, i) => {
    if (!log) return
    const key = `${log.sessionId}\u0000${log.questionId}`
    if (logPairs.has(key))
      errors[`reviewLogs[${i}].sessionId`] = '同一会话同一题重复'
    logPairs.add(key)
  })
  const exercises = input.exercises.map((e, i) => {
    const result = validateExercise(e, {
      path: `exercises[${i}]`,
      catalog: { chapters, tags },
    })
    if (!result.ok) Object.assign(errors, result.error.fieldErrors)
    claim(result.value?.id, `exercises[${i}].id`)
    return result.value ?? null
  })
  const practiceLogs = input.practiceLogs.map((log, i) => {
    const value = validatePracticeLog(log, `practiceLogs[${i}]`, errors)
    claim(value?.id, `practiceLogs[${i}].id`)
    if (
      value &&
      value.sourceQuestionId &&
      !questionIds.has(value.sourceQuestionId)
    )
      errors[`practiceLogs[${i}].sourceQuestionId`] = '来源错题不存在'
    return value
  })
  const attempts = new Set()
  practiceLogs.forEach((log, i) => {
    if (!log) return
    if (attempts.has(log.attemptId))
      errors[`practiceLogs[${i}].attemptId`] = 'attemptId 重复'
    attempts.add(log.attemptId)
  })
  const settings = input.settings
  if (typeof settings.initialized !== 'boolean')
    errors['settings.initialized'] = '必须是布尔值'
  if (!['demo', 'personal'].includes(settings.mode))
    errors['settings.mode'] = '必须是 demo 或 personal'

  if (Object.keys(errors).length)
    return fail(ERROR_CODES.VALIDATION_ERROR, '数据库校验失败', {
      fieldErrors: errors,
    })
  return ok({
    schemaVersion: SCHEMA_VERSION,
    revision: input.revision,
    courses,
    chapters,
    tags,
    questions,
    reviewLogs,
    exercises,
    practiceLogs,
    settings: { initialized: settings.initialized, mode: settings.mode },
  })
}
