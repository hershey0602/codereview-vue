// D owns runtime constants for CR-API-1.0 / schema4.
export const SCHEMA_VERSION = 4
export const STORAGE_KEY = 'codereview.db.v4'
export const IMPORT_PREVIEW_TTL_MS = 10 * 60 * 1000
export const MAX_IMPORT_BYTES = 5 * 1024 * 1024
export const MAX_STORED_IMAGE_CHARS = 3.5 * 1024 * 1024

export const MASTERY = ['weak', 'learning', 'mastered']
export const REVIEW_RATINGS = ['forgot', 'uncertain', 'mastered']
export const PRACTICE_RATINGS = ['needs_work', 'partial', 'understood']
export const LANGUAGES = ['javascript', 'python', 'java', 'cpp', 'other']
export const DIFFICULTIES = ['easy', 'medium', 'hard']
export const SOURCE_TYPES = ['local', 'ai']
export const ANALYSIS_RANGES = ['7d', '30d', 'all']
export const MASTERY_LABELS = {
  weak: '待加强',
  learning: '学习中',
  mastered: '已掌握',
}
export const PRACTICE_RATING_LABELS = {
  needs_work: '需加强',
  partial: '部分理解',
  understood: '理解',
}

export const LIMITS = {
  id: 120,
  name: 40,
  tagName: 30,
  title: 100,
  text: 10000,
  rawStatement: 30000,
  code: 20000,
  note: 10000,
  explanation: 5000,
  maxTags: 10,
  maxImages: 8,
  maxOriginalBytes: 4 * 1024 * 1024,
  aiQuestion: 2000,
}

export const ERROR_CODES = {
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  NOT_FOUND: 'NOT_FOUND',
  DUPLICATE_NAME: 'DUPLICATE_NAME',
  REFERENCE_IN_USE: 'REFERENCE_IN_USE',
  STALE_REVISION: 'STALE_REVISION',
  STORAGE_FULL: 'STORAGE_FULL',
  STORAGE_UNAVAILABLE: 'STORAGE_UNAVAILABLE',
  CORRUPTED_DATA: 'CORRUPTED_DATA',
  VERSION_UNSUPPORTED: 'VERSION_UNSUPPORTED',
  DUPLICATE_SUBMISSION: 'DUPLICATE_SUBMISSION',
  NO_EXERCISE_MATCH: 'NO_EXERCISE_MATCH',
  IMAGE_INVALID: 'IMAGE_INVALID',
  IMAGE_TOO_LARGE: 'IMAGE_TOO_LARGE',
  AI_UNAVAILABLE: 'AI_UNAVAILABLE',
  AI_UNAUTHORIZED: 'AI_UNAUTHORIZED',
  AI_RATE_LIMITED: 'AI_RATE_LIMITED',
  AI_TIMEOUT: 'AI_TIMEOUT',
  AI_INVALID_RESPONSE: 'AI_INVALID_RESPONSE',
  REQUEST_CANCELLED: 'REQUEST_CANCELLED',
  INTERNAL_ERROR: 'INTERNAL_ERROR',
}

export const REQUIRED_COMMANDS = [
  'notebook.createQuestion',
  'notebook.updateQuestion',
  'notebook.deleteQuestion',
  'notebook.setFavorite',
  'directory.create',
  'directory.rename',
  'directory.delete',
  'review.submit',
  'practice.submit',
  'import.replace',
]

export function createEmptyDatabase() {
  return {
    schemaVersion: SCHEMA_VERSION,
    revision: 0,
    courses: [],
    chapters: [],
    tags: [],
    questions: [],
    reviewLogs: [],
    exercises: [],
    practiceLogs: [],
    settings: { initialized: false, mode: 'personal' },
  }
}
