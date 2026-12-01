// G0 pure handler placeholders. Owner: C.
export const reviewCommands = {
  'review.submit': (draft, payload, context) => {
    void [draft, payload, context]
    return {
      ok: false,
      error: {
        code: 'INTERNAL_ERROR',
        message: '真实数据层尚未接入',
        retryable: false,
      },
    }
  },
}
