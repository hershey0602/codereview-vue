function read(query, key, warnings) {
  const value = query[key]
  if (value === undefined) return undefined
  if (typeof value !== 'string' || value.length > 200) {
    warnings.push(`已忽略无效参数 ${key}`)
    return undefined
  }
  return value
}
function existing(query, key, list, warnings) {
  const id = read(query, key, warnings)
  if (!id) return undefined
  if (list.some((item) => item.id === id)) return id
  warnings.push(`已忽略不存在的 ${key}`)
  return undefined
}
export function parseReviewQuery(query, catalog) {
  const warnings = []
  let mode = read(query, 'mode', warnings) ?? 'due'
  if (!['due', 'free', 'single'].includes(mode)) {
    warnings.push('复习模式无效，已切换到期复习')
    mode = 'due'
  }
  const courseId = existing(query, 'courseId', catalog.courses, warnings)
  const questionId = existing(
    query,
    'questionId',
    catalog.questions ?? [],
    warnings,
  )
  if (mode === 'single' && !questionId) {
    warnings.push('题目不存在或已删除，已返回复习设置')
    mode = 'due'
  }
  return {
    start: {
      mode,
      ...(mode === 'single' ? { questionId } : courseId ? { courseId } : {}),
    },
    warnings,
  }
}
export function parsePracticeQuery(query, catalog) {
  const warnings = []
  let mode = read(query, 'mode', warnings) ?? 'tag'
  if (!['tag', 'chapter', 'ai'].includes(mode)) {
    warnings.push('训练模式无效，已切换按标签查找')
    mode = 'tag'
  }
  return {
    mode,
    tagId: existing(query, 'tagId', catalog.tags, warnings) ?? null,
    chapterId: existing(query, 'chapterId', catalog.chapters, warnings) ?? null,
    sourceQuestionId:
      existing(query, 'sourceQuestionId', catalog.questions ?? [], warnings) ??
      null,
    warnings,
  }
}
