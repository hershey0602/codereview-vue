import type { Id, Day, Stamp, Database, Result, CommitReceipt, Question, QuestionInput,
  Course, Chapter, Tag, NotebookFilter, ExerciseFilter, ReviewStart, ReviewSession,
  ReviewRating, ReviewLog, PracticeSession, PracticeRating, PracticeLog, Exercise,
  AiGenerateInput, AiMessage, ImportPreview, Metrics, AnalysisFilter,
  CommandPayloadMap, CommandDataMap, Language, Screenshot, MergedImage } from './contracts';
export type CommitResult<T> = Promise<Result<CommitReceipt<T>>>;
export interface CommandContext { today: Day; now: Stamp; nextId(): Id }
export type CommandHandler<K extends keyof CommandPayloadMap> = (
  draft: Database, payload: CommandPayloadMap[K], context: CommandContext
) => Result<{ data: CommandDataMap[K]; changedIds: Id[] }>;
export type HandlerMap = { [K in keyof CommandPayloadMap]?: CommandHandler<K> };
export interface WorkspacePort {
  db: Database; ready: boolean; initializationError: import('./contracts').AppError | null;
  revision: number; importEpoch: number;
  initialize(mode?: 'demo' | 'personal'): Result<Database>;
  execute<K extends keyof CommandPayloadMap>(type: K, payload: CommandPayloadMap[K], options: { expectedRevision: number }): CommitResult<CommandDataMap[K]>;
  replaceFromImport(previewId: Id): CommitResult<{ revision: number }>;
}
export interface NotebookPort {
  questionById(id: Id): Question | null;
  filterQuestions(filter: NotebookFilter): Question[];
  chapterCounts: Record<Id,number>; tagCounts: Record<Id,number>;
  createQuestion(input: QuestionInput, commandId: Id): CommitResult<Question>;
  updateQuestion(id: Id, input: QuestionInput, commandId: Id): CommitResult<Question>;
  deleteQuestion(id: Id, commandId: Id): CommitResult<{id: Id}>;
  setFavorite(id: Id, value: boolean, commandId: Id): CommitResult<Question>;
  createCourse(input: {name:string;color:string}, commandId:Id): CommitResult<Course>;
  createChapter(input: {courseId:Id;name:string}, commandId:Id): CommitResult<Chapter>;
  createTag(input: {name:string}, commandId:Id): CommitResult<Tag>;
  renameDirectory(input:{kind:'course'|'chapter'|'tag';id:Id;name:string},commandId:Id): CommitResult<Course|Chapter|Tag>;
  deleteDirectory(input:{kind:'course'|'chapter'|'tag';id:Id},commandId:Id): CommitResult<{id:Id}>;
}
export interface ReviewPort {
  session: ReviewSession | null; currentQuestion: Question | null;
  progress:{completed:number;total:number;index:number}; dueToday:Question[]; overdue:Question[]; dueQueue:Question[];
  startSession(start:ReviewStart):Result<ReviewSession>;
  setAnswerCode(code:string):Result<void>; reveal():Result<void>;
  selectRating(rating:ReviewRating):Result<void>;
  submitStatus():CommitResult<ReviewLog>; exitSession():void;
}
export interface PracticePort {
  attempt:PracticeSession|null; currentExercise:Exercise|null;
  findExercises(filter:ExerciseFilter):Exercise[];
  startAttempt(input:{exerciseId:Id;sourceQuestionId?:Id}):Result<PracticeSession>;
  setCode(code:string):Result<void>; revealReference():Result<void>;
  setRating(rating:PracticeRating):Result<void>;
  submitStatus():CommitResult<PracticeLog>; exitAttempt():void;
}
export interface AiPort {
  availability:{chat:boolean;generate:boolean};
  sendMessage(input:{questionId:Id;text:string;includeCode:boolean;requestId:Id}):Promise<Result<AiMessage>>;
  generateExercises(input:AiGenerateInput,requestId:Id):Promise<Result<Exercise[]>>;
  cancel(requestId:Id):void; clearConversation(questionId:Id):void;
}
export interface ParseResult {description:string;sampleInput:string;sampleOutput:string;recognizedSections:string[];warnings:string[]}
export interface ComposerOptions { maxFiles:8;maxOriginalBytes:number;maxWidth:1400;maxSingleHeight:5000;maxMergedHeight:24000;maxStoredChars:number }
export interface ServicesPort {
  parseStatement(raw:string):ParseResult;
  calculateMetrics(db:Database,filter:AnalysisFilter,today:Day):Metrics;
  readAndCompose(files:File[],options:ComposerOptions,signal:AbortSignal):Promise<Result<{images:Screenshot[];mergedImage:MergedImage|null}>>;
  composeExisting(images:Screenshot[],signal:AbortSignal):Promise<Result<MergedImage|null>>;
  exportDb(db:Database):{blob:Blob;fileName:string};
  prepareImport(file:File,currentDb:Database):Promise<Result<ImportPreview>>;
  highlightCode(text:string,language:Language):string;
}
