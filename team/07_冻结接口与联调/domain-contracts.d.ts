/** CodeReview V3.1 · Specification contract, used by JS via JSDoc. */
export type Id = string;
export type Day = string; // validated local calendar YYYY-MM-DD
export type Stamp = string; // ISO UTC
export type Mastery = 'weak' | 'learning' | 'mastered';
export type ReviewRating = 'forgot' | 'uncertain' | 'mastered';
export type PracticeRating = 'needs_work' | 'partial' | 'understood';
export type Language = 'javascript' | 'python' | 'java' | 'cpp' | 'other';
export type Difficulty = 'easy' | 'medium' | 'hard';
export type PracticeMode = 'tag' | 'chapter' | 'ai';
export type SourceType = 'local' | 'ai';
export interface Course { id: Id; name: string; color: string; createdAt: Stamp }
export interface Chapter { id: Id; courseId: Id; name: string; createdAt: Stamp }
export interface Tag { id: Id; name: string; createdAt: Stamp }
export interface Screenshot { id: Id; dataUrl: string; width: number; height: number; order: number }
export interface MergedImage { dataUrl: string; width: number; height: number }
export interface QuestionInput {
  title: string; chapterId: Id; tagIds: Id[]; language: Language;
  difficulty: Difficulty; rawStatement: string;
  description: string; sampleInput: string; sampleOutput: string;
  images: Screenshot[]; mergedImage: MergedImage | null;
  wrongCode: string; referenceCode: string; note: string;
}
export interface Question extends QuestionInput {
  id: Id; favorite: boolean; mastery: Mastery; nextReviewDate: Day | null;
  createdAt: Stamp; updatedAt: Stamp;
}
export interface QuestionDraft extends QuestionInput { dirty: boolean }
export interface ReviewLog {
  id: Id; sessionId: Id; questionId: Id; reviewedAt: Stamp;
  rating: ReviewRating; answerCode: string; nextReviewDate: Day | null;
  tagIdsSnapshot: Id[]; chapterIdSnapshot: Id; courseIdSnapshot: Id;
  questionTitleSnapshot: string;
}
export interface Exercise {
  id: Id; title: string; chapterId: Id | null; tagIds: Id[]; language: Language;
  difficulty: Difficulty; description: string; sampleInput: string; sampleOutput: string;
  referenceCode: string; explanation: string; sourceType: SourceType;
  sourceRef: string; verified: boolean; createdAt: Stamp;
}
export interface PracticeLog {
  id: Id; attemptId: Id; sessionId: Id; exerciseId: Id; sourceQuestionId: Id | null;
  submittedCode: string; selfRating: PracticeRating; isCorrect: null; answeredAt: Stamp;
  tagIdsSnapshot: Id[]; chapterIdSnapshot: Id | null; courseIdSnapshot: Id | null;
  exerciseSnapshot: Exercise;
}
export interface Database {
  schemaVersion: 4; revision: number;
  courses: Course[]; chapters: Chapter[]; tags: Tag[]; questions: Question[];
  reviewLogs: ReviewLog[]; exercises: Exercise[]; practiceLogs: PracticeLog[];
  settings: { initialized: boolean; mode: 'demo' | 'personal' };
}
export type ErrorCode = 'VALIDATION_ERROR' | 'NOT_FOUND' | 'DUPLICATE_NAME'
  | 'REFERENCE_IN_USE' | 'STALE_REVISION' | 'STORAGE_FULL' | 'STORAGE_UNAVAILABLE'
  | 'CORRUPTED_DATA' | 'VERSION_UNSUPPORTED' | 'DUPLICATE_SUBMISSION'
  | 'NO_EXERCISE_MATCH' | 'IMAGE_INVALID' | 'IMAGE_TOO_LARGE' | 'AI_UNAVAILABLE'
  | 'AI_UNAUTHORIZED' | 'AI_RATE_LIMITED' | 'AI_TIMEOUT' | 'AI_INVALID_RESPONSE'
  | 'REQUEST_CANCELLED' | 'INTERNAL_ERROR';
export interface AppError { code: ErrorCode; message: string; fieldErrors?: Record<string,string>; retryable: boolean }
export type Result<T> = { ok: true; value: T } | { ok: false; error: AppError };
export interface CommitReceipt<T> { data: T; revision: number; changedIds: Id[] }
export interface NotebookFilter {
  q: string; courseId: Id | null; chapterId: Id | null; tagIds: Id[];
  mastery: Mastery | null; favorite: boolean;
  sort: 'updated-desc' | 'created-desc' | 'review-asc';
}
export interface ExerciseFilter {
  mode: 'tag' | 'chapter'; tagIds: Id[]; chapterId: Id | null;
  q: string; sort: 'created-desc' | 'title-asc';
}
export interface AnalysisFilter { courseId: Id | null; range: '7d' | '30d' | 'all' }
export interface ReviewStart { mode: 'due' | 'free' | 'single'; questionId?: Id; courseId?: Id }
export interface ReviewSession {
  id: Id; mode: ReviewStart['mode']; questionIds: Id[]; index: number;
  answerCode: string; revealed: boolean; rating: ReviewRating | null; pending: boolean;
  completedLogIds: Id[]; skippedIds: Id[];
}
export interface PracticeSession {
  sessionId: Id; attemptId: Id; exerciseId: Id; sourceQuestionId: Id | null;
  code: string; revealed: boolean; selfRating: PracticeRating | null;
  pending: boolean; submittedLogId: Id | null;
}
export interface ImportPreview {
  previewId: Id; expectedRevision: number; schemaVersion: 4;
  counts: { courses: number; chapters: number; tags: number; questions: number; reviewLogs: number; exercises: number; practiceLogs: number };
  warnings: string[]; excludedLegacyRecords: { kind: string; id: Id; reason: string }[];
}
export interface AiMessage { id: Id; role: 'user' | 'assistant'; content: string; createdAt: Stamp }
export interface AiGenerateInput {
  tagIds: Id[]; chapterId: Id | null; sourceQuestionId: Id | null;
  language: Language; difficulty: Difficulty; direction: 'same' | 'advanced'; count: 1 | 2 | 3;
}
export interface Metrics {
  questionTotal: number; dueToday: number; overdue: number; reviewCount: number;
  practiceCount: number; practiceUnderstoodRate: number | null; // [0,1], not a code correctness score
  masteryDistribution: Record<Mastery, number>;
  tagDistribution: { tagId: Id; count: number }[];
  practiceRatingDistribution: Record<PracticeRating, number>;
  dailyReview: { day: Day; count: number }[];
  dailyPractice: { day: Day; count: number }[];
  activity: { day: Day; count: number }[];
  weakTags: { tagId: Id; sampleCount: number; understoodCount: number; rate: number }[];
}
export interface CommandPayloadMap {
  'notebook.createQuestion': { input: QuestionInput; commandId: Id };
  'notebook.updateQuestion': { questionId: Id; input: QuestionInput; commandId: Id };
  'notebook.deleteQuestion': { questionId: Id; commandId: Id };
  'notebook.setFavorite': { questionId: Id; value: boolean; commandId: Id };
  'directory.create': { kind: 'course' | 'chapter' | 'tag'; name: string; courseId?: Id; color?: string; commandId: Id };
  'directory.rename': { kind: 'course' | 'chapter' | 'tag'; id: Id; name: string; commandId: Id };
  'directory.delete': { kind: 'course' | 'chapter' | 'tag'; id: Id; commandId: Id };
  'review.submit': { sessionId: Id; questionId: Id; rating: ReviewRating; answerCode: string; commandId: Id };
  'practice.submit': { attemptId: Id; sessionId: Id; exerciseSnapshot: Exercise; sourceQuestionId: Id | null; submittedCode: string; selfRating: PracticeRating; commandId: Id };
  'import.replace': { validatedDatabase: Database; previewId: Id; commandId: Id };
}
export interface CommandDataMap {
  'notebook.createQuestion': Question; 'notebook.updateQuestion': Question;
  'notebook.deleteQuestion': { id: Id }; 'notebook.setFavorite': Question;
  'directory.create': Course | Chapter | Tag; 'directory.rename': Course | Chapter | Tag;
  'directory.delete': { id: Id }; 'review.submit': ReviewLog;
  'practice.submit': PracticeLog; 'import.replace': { revision: number };
}
export interface WorkspaceCommands {
  execute<K extends keyof CommandPayloadMap>(type: K, payload: CommandPayloadMap[K],
    options: { expectedRevision: number }): Promise<Result<CommitReceipt<CommandDataMap[K]>>>;
}
