// G0 pure handler placeholders. Owner: B.
export const notebookCommands = {
  'notebook.createQuestion': (draft, payload, context) => {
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
  'notebook.updateQuestion': (draft, payload, context) => {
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
  'notebook.deleteQuestion': (draft, payload, context) => {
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
  'notebook.setFavorite': (draft, payload, context) => {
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
  'directory.create': (draft, payload, context) => {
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
  'directory.rename': (draft, payload, context) => {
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
  'directory.delete': (draft, payload, context) => {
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
