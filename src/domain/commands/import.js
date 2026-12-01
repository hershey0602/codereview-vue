// G0 pure handler placeholders. Owner: D.
export const importCommands = {
  'import.replace': (draft, payload, context) => {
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
