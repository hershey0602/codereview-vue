// G0 placeholder. Owner: C. Replace in G1; see src/domain/ports.d.ts.
/** G0 signature: see team/07_冻结接口与联调/API_REGISTRY.json and src/domain/ports.d.ts. */
export async function getCapabilities(signal) {
  void [signal]
  return { ok: true, value: { chat: false, generate: false } }
}
/** G0 signature: see team/07_冻结接口与联调/API_REGISTRY.json and src/domain/ports.d.ts. */
export async function chat(payload, signal) {
  void [payload, signal]
  return {
    ok: false,
    error: {
      code: 'AI_UNAVAILABLE',
      message: 'AI服务尚未连接',
      retryable: false,
    },
  }
}
/** G0 signature: see team/07_冻结接口与联调/API_REGISTRY.json and src/domain/ports.d.ts. */
export async function generate(payload, signal) {
  void [payload, signal]
  return {
    ok: false,
    error: {
      code: 'AI_UNAVAILABLE',
      message: 'AI服务尚未连接',
      retryable: false,
    },
  }
}
