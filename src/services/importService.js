// G0 placeholder. Owner: D. Replace in G1; see src/domain/ports.d.ts.
/** G0 signature: see team/07_冻结接口与联调/API_REGISTRY.json and src/domain/ports.d.ts. */
export async function createImportPreview(file, currentDb) {
  void [file, currentDb]
  return {
    ok: false,
    error: {
      code: 'INTERNAL_ERROR',
      message: '真实数据层尚未接入',
      retryable: false,
    },
  }
}
/** G0 signature: see team/07_冻结接口与联调/API_REGISTRY.json and src/domain/ports.d.ts. */
export function resolveImportPreview(previewId, revision) {
  void [previewId, revision]
  return {
    ok: false,
    error: {
      code: 'INTERNAL_ERROR',
      message: '真实数据层尚未接入',
      retryable: false,
    },
  }
}
