// G0 placeholder. Owner: A. Replace in G1; see src/domain/ports.d.ts.
/** G0 signature: see team/07_冻结接口与联调/API_REGISTRY.json and src/domain/ports.d.ts. */
export async function readAndCompose(files, options, signal) {
  void [files, options, signal]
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
export async function composeExisting(images, signal) {
  void [images, signal]
  return {
    ok: false,
    error: {
      code: 'INTERNAL_ERROR',
      message: '真实数据层尚未接入',
      retryable: false,
    },
  }
}
