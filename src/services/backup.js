// G0 placeholder. Owner: A. Replace in G1; see src/domain/ports.d.ts.
import { createImportPreview } from './importService.js'
/** G0 signature: see team/07_冻结接口与联调/API_REGISTRY.json and src/domain/ports.d.ts. */
export function exportDb(db) {
  void [db]
  throw new Error('G0: exportDb 尚未实现，由 A 在 G1 接手')
}
/** G0 signature: see team/07_冻结接口与联调/API_REGISTRY.json and src/domain/ports.d.ts. */
export async function prepareImport(file, currentDb) {
  void [file, currentDb]
  return createImportPreview(file, currentDb)
}
