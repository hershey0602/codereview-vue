import {
  parseNotebookQuery,
  serializeNotebookFilter,
} from '../../domain/query/notebook.js'

export const languageLabels = {
  javascript: 'JavaScript',
  python: 'Python',
  java: 'Java',
  cpp: 'C++',
  other: '其他',
}
export const difficultyLabels = { easy: '简单', medium: '中等', hard: '困难' }

export function notebookLocation(query, catalog) {
  return {
    name: 'notebook',
    query: serializeNotebookFilter(
      parseNotebookQuery(query ?? {}, catalog).filter,
    ),
  }
}

export function editorOrigin(router, query, questionId) {
  const value = query.returnTo
  if (
    typeof value !== 'string' ||
    !/^\/(?!\/)/.test(value) ||
    /[\r\n\\]/.test(value)
  )
    return null
  const resolved = router.resolve(value)
  if (resolved.name === 'notebook' || resolved.name === 'dashboard')
    return resolved
  if (
    resolved.name === 'question-detail' &&
    questionId &&
    resolved.params.questionId === questionId
  )
    return resolved
  return null
}

// Keep the ID for an unchanged request so storage failures can be retried idempotently.
export function createCommandIntent() {
  let previous
  return (payload) => {
    const fingerprint = JSON.stringify(payload)
    if (previous?.fingerprint !== fingerprint)
      previous = { fingerprint, id: crypto.randomUUID() }
    return previous.id
  }
}
