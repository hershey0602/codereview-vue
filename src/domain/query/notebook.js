const defaultSort = 'updated-desc'
export const masteryLabels = {
  weak: '待加强',
  learning: '学习中',
  mastered: '已掌握',
}
export const sortLabels = {
  'updated-desc': '最近更新',
  'created-desc': '最近创建',
  'review-asc': '复习日期',
}

export function parseNotebookQuery(query, catalog) {
  const warnings = []
  const filter = {
    q: '',
    courseId: null,
    chapterId: null,
    tagIds: [],
    mastery: null,
    favorite: false,
    sort: defaultSort,
  }
  if (typeof query.q === 'string') {
    const chars = [...query.q.trim()]
    filter.q = chars.slice(0, 100).join('')
    if (chars.length > 100) warnings.push('搜索内容最多 100 字')
  } else if (Object.hasOwn(query, 'q')) warnings.push('搜索参数无效，已移除')

  for (const [key, items, label] of [
    ['courseId', catalog.courses, '课程'],
    ['chapterId', catalog.chapters, '章节'],
  ]) {
    if (!Object.hasOwn(query, key)) continue
    const item = items.find(({ id }) => id === query[key])
    if (
      item &&
      (!item.courseId || !filter.courseId || filter.courseId === item.courseId)
    )
      filter[key] = item.id
    else warnings.push(`${label}参数无效，已移除`)
  }

  if (Object.hasOwn(query, 'tagIds')) {
    const tags =
      typeof query.tagIds === 'string' ? query.tagIds.split(',') : ['']
    filter.tagIds = [
      ...new Set(
        tags.filter((id) => catalog.tags.some((tag) => tag.id === id)),
      ),
    ]
    if (tags.some((id) => !filter.tagIds.includes(id)))
      warnings.push('无效标签已移除')
  }
  for (const [key, accepted, label] of [
    ['mastery', Object.keys(masteryLabels), '状态'],
    ['sort', Object.keys(sortLabels), '排序'],
  ]) {
    if (!Object.hasOwn(query, key)) continue
    if (accepted.includes(query[key])) filter[key] = query[key]
    else warnings.push(`${label}参数无效，已移除`)
  }
  if (query.favorite === '1' || query.favorite === 'true')
    filter.favorite = true
  else if (
    Object.hasOwn(query, 'favorite') &&
    !['0', 'false'].includes(query.favorite)
  )
    warnings.push('收藏参数无效，已移除')
  return { filter, warnings }
}

export function serializeNotebookFilter(filter) {
  const { q, courseId, chapterId, tagIds, mastery, favorite, sort } = filter
  return {
    ...(q && { q }),
    ...(courseId && { courseId }),
    ...(chapterId && { chapterId }),
    ...(tagIds.length && { tagIds: tagIds.join(',') }),
    ...(mastery && { mastery }),
    ...(favorite && { favorite: '1' }),
    ...(sort !== defaultSort && { sort }),
  }
}
