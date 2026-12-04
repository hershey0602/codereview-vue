// Owner D. Pure command handler; only mutates the injected draft.
import { ERROR_CODES } from '../constants.js'
import { fail, ok } from '../validation.js'
import { resolveImportPreview } from '../../services/importService.js'

export const importCommands = {
  'import.replace': (draft, payload, context) => {
    void context
    if (typeof payload?.previewId !== 'string' || payload.previewId === '')
      return fail(ERROR_CODES.VALIDATION_ERROR, '缺少导入预览 ID')
    // The preview is the only trusted source: never accept a caller-supplied db.
    const resolved = resolveImportPreview(payload.previewId, draft.revision)
    if (!resolved.ok) return resolved
    const baseRevision = draft.revision
    for (const key of Object.keys(draft)) delete draft[key]
    Object.assign(draft, resolved.value)
    draft.revision = baseRevision
    return ok({ data: { revision: baseRevision + 1 }, changedIds: [] })
  },
}
