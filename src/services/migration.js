// Owner D. Explicit, preview-only migration of legacy backups into schema4.
import { ERROR_CODES, LIMITS } from '../domain/constants.js'
import {
  addCalendarDays,
  isStamp,
  isValidDay,
  localDay,
} from '../domain/dates.js'
import {
  fail,
  ok,
  validateDatabase,
  validateExercise,
} from '../domain/validation.js'

const DATA_URL = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/
const chars = (text) => Array.from(text).length

function mergeNote(note, summary, source, errorType) {
  const parts = []
  if (typeof note === 'string' && note.trim()) parts.push(note)
  if (typeof summary === 'string' && summary.trim())
    parts.push(`知识总结：\n${summary}`)
  if (typeof source === 'string' && source.trim()) parts.push(`来源：${source}`)
  if (typeof errorType === 'string' && errorType.trim())
    parts.push(`原错误类型：${errorType}`)
  return parts.join('\n\n')
}

function stamp(value, fallback) {
  return isStamp(value) ? value : fallback
}

function finish(database, warnings, excludedLegacyRecords) {
  const validated = validateDatabase(database)
  if (!validated.ok) return validated
  return ok({
    database: validated.value,
    warnings,
    excludedLegacyRecords,
  })
}

function baseDatabase() {
  return {
    schemaVersion: 4,
    revision: 0,
    courses: [],
    chapters: [],
    tags: [],
    questions: [],
    reviewLogs: [],
    exercises: [],
    practiceLogs: [],
    settings: { initialized: true, mode: 'personal' },
  }
}

/**
 * schema3 -> schema4. Old复盘字段按固定顺序合入单一 note；超过上限直接阻止，
 * 绝不截断。旧选择题记录只列入排除明细，不进入训练指标。
 */
export function migrateSchema3(raw, now = new Date()) {
  if (raw?.schemaVersion !== 3)
    return fail(ERROR_CODES.VERSION_UNSUPPORTED, '不是 schema3 备份')
  const fallback = now.toISOString(),
    warnings = [],
    excludedLegacyRecords = [],
    database = baseDatabase()
  database.courses = (raw.courses ?? []).map((course) => ({
    ...course,
    color: course.color ?? '#6156D9',
    createdAt: stamp(course.createdAt, fallback),
  }))
  database.chapters = (raw.chapters ?? []).map((chapter) => ({
    ...chapter,
    createdAt: stamp(chapter.createdAt, fallback),
  }))
  database.tags = (raw.tags ?? []).map((tag) => ({
    ...tag,
    createdAt: stamp(tag.createdAt, fallback),
  }))
  for (const [index, question] of (raw.questions ?? []).entries()) {
    const note = mergeNote(
      question.note,
      question.summary,
      question.source,
      question.errorType,
    )
    if (chars(note) > LIMITS.note)
      return fail(
        ERROR_CODES.VALIDATION_ERROR,
        `第 ${index + 1} 道题的旧笔记合并后超过 ${LIMITS.note} 字，已阻止导入且未截断；请先编辑备份文件`,
      )
    const {
      note: _old,
      summary: _summary,
      source: _source,
      errorType: _type,
      ...rest
    } = question
    database.questions.push({
      ...rest,
      rawStatement: question.rawStatement ?? '',
      images: question.images ?? [],
      mergedImage: question.mergedImage ?? null,
      wrongCode: question.wrongCode ?? '',
      referenceCode: question.referenceCode ?? '',
      note,
      favorite: Boolean(question.favorite),
      createdAt: stamp(question.createdAt, fallback),
      updatedAt: stamp(question.updatedAt, fallback),
    })
  }
  for (const [index, log] of (raw.reviewLogs ?? []).entries()) {
    const answerCode = log.answerCode ?? log.answerDraft
    if (typeof answerCode !== 'string' || answerCode.trim() === '') {
      excludedLegacyRecords.push({
        kind: 'reviewLog',
        id: log.id ?? `review-${index}`,
        reason: '旧记录缺少有效作答代码，不生成空代码复习日志',
      })
      continue
    }
    const { answerDraft: _draft, ...rest } = log
    database.reviewLogs.push({ ...rest, answerCode })
  }
  const removedExercises = new Set()
  for (const [index, exercise] of (raw.exercises ?? []).entries()) {
    if (
      Object.hasOwn(exercise, 'type') ||
      Object.hasOwn(exercise, 'options') ||
      Object.hasOwn(exercise, 'correctOptionId')
    ) {
      removedExercises.add(exercise.id)
      excludedLegacyRecords.push({
        kind: 'exercise',
        id: exercise.id ?? `exercise-${index}`,
        reason: '旧选择题不属于编程训练，已排除',
      })
      continue
    }
    database.exercises.push({
      ...exercise,
      verified: Boolean(exercise.verified),
    })
  }
  for (const [index, log] of (raw.practiceLogs ?? []).entries()) {
    const legacyChoice =
      typeof log.isCorrect === 'boolean' ||
      removedExercises.has(log.exerciseId) ||
      Object.hasOwn(log, 'options')
    if (legacyChoice) {
      excludedLegacyRecords.push({
        kind: 'practiceLog',
        id: log.id ?? `practice-${index}`,
        reason: '旧选择题训练记录不混入编程自评指标，已排除',
      })
      continue
    }
    database.practiceLogs.push({ ...log, isCorrect: null })
  }
  if (excludedLegacyRecords.length)
    warnings.push(
      `已排除 ${excludedLegacyRecords.length} 条无法安全转换的旧记录，详情见下方明细；原备份文件保持不变。`,
    )
  return finish(database, warnings, excludedLegacyRecords)
}

function decodeImageDataUrl(dataUrl) {
  return new Promise((resolve) => {
    if (typeof Image === 'undefined') {
      resolve({ ok: false })
      return
    }
    const image = new Image()
    const timeout = setTimeout(() => resolve({ ok: false }), 4000)
    image.onload = () => {
      clearTimeout(timeout)
      resolve({
        ok: true,
        value: {
          dataUrl,
          width: image.naturalWidth,
          height: image.naturalHeight,
        },
      })
    }
    image.onerror = () => {
      clearTimeout(timeout)
      resolve({ ok: false })
    }
    image.src = dataUrl
  })
}

function tagNameMap(raw, fallback) {
  const map = new Map(),
    tags = []
  const entries = [...(raw.tags ?? []), ...(raw.tagCatalog ?? [])]
  for (const [index, entry] of entries.entries()) {
    const name = typeof entry === 'string' ? entry : entry?.name
    if (typeof name !== 'string' || !name.trim()) continue
    const key = name.trim().toLowerCase()
    if (map.has(key)) continue
    const id = (typeof entry === 'object' && entry.id) || `tag-legacy-${index}`
    map.set(key, id)
    tags.push({ id, name: name.trim(), createdAt: fallback })
  }
  return { map, tags }
}

function mapTagNames(names, tagMap, fallback, tags) {
  const result = []
  for (const name of names ?? []) {
    if (typeof name !== 'string') continue
    const key = name.trim().toLowerCase()
    if (!key) continue
    if (!tagMap.has(key)) {
      const id = `tag-legacy-${tags.length}`
      tagMap.set(key, id)
      tags.push({ id, name: name.trim(), createdAt: fallback })
    }
    const id = tagMap.get(key)
    if (!result.includes(id)) result.push(id)
  }
  return result
}

/**
 * schema1 旧网页原型 -> schema4。topicIds 是名称，必须映射为 Tag ID；
 * 旧选择题和缺代码日志只列排除，不伪造数据。图片需真实解码，失败即阻止。
 */
export async function importPrototypeV1(raw, now = new Date()) {
  if (raw?.schemaVersion !== 1)
    return fail(ERROR_CODES.VERSION_UNSUPPORTED, '不是 schema1 旧原型备份')
  const fallback = now.toISOString(),
    warnings = [],
    excludedLegacyRecords = [],
    database = baseDatabase()
  database.courses = (raw.courses ?? []).map((course) => ({
    id: course.id,
    name: course.name,
    color: /^#[0-9a-fA-F]{6}$/.test(course.color ?? '')
      ? course.color
      : '#6156D9',
    createdAt: stamp(course.createdAt, fallback),
  }))
  const courseIds = new Set(database.courses.map((course) => course.id))
  database.chapters = (raw.chapters ?? []).map((chapter) => ({
    id: chapter.id,
    courseId: chapter.courseId,
    name: chapter.name,
    createdAt: stamp(chapter.createdAt, fallback),
  }))
  for (const [index, chapter] of (raw.chapters ?? []).entries()) {
    if (!courseIds.has(chapter.courseId))
      excludedLegacyRecords.push({
        kind: 'chapter',
        id: chapter.id ?? `chapter-${index}`,
        reason: '所属课程不存在，未转换该章节',
      })
  }
  database.chapters = database.chapters.filter((chapter) =>
    courseIds.has(chapter.courseId),
  )
  const { map: tagMap, tags } = tagNameMap(raw, fallback)
  database.tags = tags
  const chapterIds = new Set(database.chapters.map((chapter) => chapter.id))
  const tomorrow = addCalendarDays(localDay(now), 1)
  for (const [index, question] of (raw.questions ?? []).entries()) {
    const note = mergeNote(
      question.note ?? question.reason,
      question.summary,
      question.source,
    )
    if (chars(note) > LIMITS.note)
      return fail(
        ERROR_CODES.VALIDATION_ERROR,
        `第 ${index + 1} 道题的旧笔记合并后超过 ${LIMITS.note} 字，已阻止导入且未截断`,
      )
    if (!chapterIds.has(question.chapterId)) {
      excludedLegacyRecords.push({
        kind: 'question',
        id: question.id ?? `question-${index}`,
        reason: '章节不存在或已排除，未转换该题',
      })
      continue
    }
    const images = []
    for (const [imageIndex, dataUrl] of (question.images ?? []).entries()) {
      if (typeof dataUrl !== 'string' || !DATA_URL.test(dataUrl))
        return fail(
          ERROR_CODES.IMAGE_INVALID,
          `第 ${index + 1} 道题第 ${imageIndex + 1} 张截图不是合法图片，已阻止导入`,
        )
      const decoded = await decodeImageDataUrl(dataUrl)
      if (!decoded.ok || !decoded.value.width || !decoded.value.height)
        return fail(
          ERROR_CODES.IMAGE_INVALID,
          `第 ${index + 1} 道题第 ${imageIndex + 1} 张截图无法解码，已阻止导入`,
        )
      images.push({
        ...decoded.value,
        id: `image-legacy-${index}-${imageIndex}`,
        order: imageIndex,
      })
    }
    database.questions.push({
      id: question.id,
      title: question.title,
      chapterId: question.chapterId,
      tagIds: mapTagNames(
        question.topicIds ?? question.tagIds,
        tagMap,
        fallback,
        database.tags,
      ),
      language: question.language ?? 'javascript',
      difficulty: question.difficulty ?? 'medium',
      rawStatement: question.rawPaste ?? question.rawStatement ?? '',
      description: question.description ?? '',
      sampleInput: question.sampleInput ?? '',
      sampleOutput: question.sampleOutput ?? '',
      images,
      mergedImage:
        images.length > 0
          ? {
              dataUrl: images[0].dataUrl,
              width: images[0].width,
              height: images.reduce((sum, image) => sum + image.height, 0),
            }
          : null,
      wrongCode: question.wrongCode ?? '',
      referenceCode: question.correctCode ?? question.referenceCode ?? '',
      note,
      favorite: Boolean(question.favorite),
      mastery:
        question.mastery === 'mastered'
          ? 'mastered'
          : (question.mastery ?? 'weak'),
      nextReviewDate:
        question.mastery === 'mastered'
          ? null
          : isValidDay(question.nextReviewDate)
            ? question.nextReviewDate
            : tomorrow,
      createdAt: stamp(question.createdAt, fallback),
      updatedAt: stamp(question.updatedAt, fallback),
    })
  }
  const questionIds = new Set(database.questions.map((question) => question.id))
  const courseIdByName = new Map(
    database.courses.map((course) => [
      course.name.trim().toLowerCase(),
      course.id,
    ]),
  )
  const chapterIdByName = new Map(
    database.chapters.map((chapter) => [
      chapter.name.trim().toLowerCase(),
      chapter.id,
    ]),
  )
  for (const [index, log] of (raw.reviewLogs ?? []).entries()) {
    const answerCode = log.answerCode ?? log.answerDraft
    const id = log.id ?? `review-${index}`
    if (
      typeof answerCode !== 'string' ||
      answerCode.trim() === '' ||
      !questionIds.has(log.questionId)
    ) {
      excludedLegacyRecords.push({
        kind: 'reviewLog',
        id,
        reason: '旧复习记录缺少代码或题目不存在，不生成不可追溯日志',
      })
      continue
    }
    const { answerDraft: _draft, ...rest } = log
    const courseSnapshot =
      courseIdByName.get(
        String(log.courseIdSnapshot ?? '')
          .trim()
          .toLowerCase(),
      ) ?? (courseIds.has(log.courseIdSnapshot) ? log.courseIdSnapshot : null)
    const chapterSnapshot =
      chapterIdByName.get(
        String(log.chapterIdSnapshot ?? '')
          .trim()
          .toLowerCase(),
      ) ??
      (chapterIds.has(log.chapterIdSnapshot) ? log.chapterIdSnapshot : null)
    if (!courseSnapshot || !chapterSnapshot) {
      excludedLegacyRecords.push({
        kind: 'reviewLog',
        id,
        reason: '旧复习记录无法定位课程或章节快照，已排除',
      })
      continue
    }
    database.reviewLogs.push({
      ...rest,
      id,
      answerCode,
      chapterIdSnapshot: chapterSnapshot,
      courseIdSnapshot: courseSnapshot,
      questionTitleSnapshot:
        log.questionTitleSnapshot ??
        database.questions.find((question) => question.id === log.questionId)
          ?.title ??
        '',
      tagIdsSnapshot: mapTagNames(
        log.tagIdsSnapshot ??
          database.questions.find((q) => q.id === log.questionId)?.tagIds,
        tagMap,
        fallback,
        database.tags,
      ),
      nextReviewDate:
        log.rating === 'mastered'
          ? null
          : isValidDay(log.nextReviewDate)
            ? log.nextReviewDate
            : tomorrow,
    })
  }
  for (const [index, log] of (raw.practiceLogs ?? []).entries()) {
    if (
      typeof log.isCorrect === 'boolean' ||
      Object.hasOwn(log, 'options') ||
      typeof log.correctOptionId === 'string'
    ) {
      excludedLegacyRecords.push({
        kind: 'practiceLog',
        id: log.id ?? `practice-${index}`,
        reason: '旧选择题训练记录不转为编程自评，已排除',
      })
      continue
    }
    if (
      typeof log.submittedCode !== 'string' ||
      log.submittedCode.trim() === ''
    ) {
      excludedLegacyRecords.push({
        kind: 'practiceLog',
        id: log.id ?? `practice-${index}`,
        reason: '缺少有效作答代码，不生成训练记录',
      })
      continue
    }
    const snapshot = log.exerciseSnapshot ?? {
      id: log.exerciseId ?? `exercise-legacy-${index}`,
      title: log.exerciseTitle ?? '旧原型训练题',
      chapterId: null,
      tagIds: mapTagNames(log.tagIdsSnapshot, tagMap, fallback, database.tags),
      language: ['javascript', 'python', 'java', 'cpp', 'other'].includes(
        log.language,
      )
        ? log.language
        : 'javascript',
      difficulty: 'medium',
      description:
        log.exerciseDescription ?? '旧原型迁移，题面已丢失，待补充核验',
      sampleInput: '',
      sampleOutput: '',
      referenceCode: log.referenceCode ?? '',
      explanation: '',
      sourceType: 'local',
      sourceRef: '旧原型迁移，待人工核验',
      verified: false,
      createdAt: fallback,
    }
    const checked = validateExercise(snapshot, {
      catalog: { chapters: database.chapters, tags: database.tags },
    })
    if (!checked.ok) {
      excludedLegacyRecords.push({
        kind: 'practiceLog',
        id: log.id ?? `practice-${index}`,
        reason: '训练题快照缺少必填字段，无法安全转换',
      })
      continue
    }
    if (!database.exercises.some((item) => item.id === checked.value.id))
      database.exercises.push(checked.value)
    database.practiceLogs.push({
      id: log.id,
      attemptId: log.attemptId,
      sessionId: log.sessionId,
      exerciseId: checked.value.id,
      sourceQuestionId:
        log.sourceQuestionId && questionIds.has(log.sourceQuestionId)
          ? log.sourceQuestionId
          : null,
      submittedCode: log.submittedCode,
      selfRating: log.selfRating,
      isCorrect: null,
      answeredAt: log.answeredAt,
      tagIdsSnapshot: mapTagNames(
        log.tagIdsSnapshot,
        tagMap,
        fallback,
        database.tags,
      ),
      chapterIdSnapshot: log.chapterIdSnapshot ?? null,
      courseIdSnapshot: log.courseIdSnapshot ?? null,
      exerciseSnapshot: checked.value,
    })
  }
  if (excludedLegacyRecords.length)
    warnings.push(
      `已排除 ${excludedLegacyRecords.length} 条旧原型记录，原备份文件保持不变；未伪造代码、答案或题目。`,
    )
  return finish(database, warnings, excludedLegacyRecords)
}
