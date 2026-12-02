import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import fixture from '../../team/07_冻结接口与联调/fixture.schema4.json'
import catalog from '../../src/data/courseCatalog.json'
import exercises from '../../src/data/exercises/member-b.json'
import { STORAGE_KEY } from '../../src/domain/constants.js'
import {
  notebookCommands as handlers,
  validateNotebookInput,
  isScreenshotUrl,
} from '../../src/domain/commands/notebook.js'
import { parseStatement } from '../../src/domain/statementParser.js'
import {
  parseNotebookQuery,
  serializeNotebookFilter,
} from '../../src/domain/query/notebook.js'
import { useNotebookStore } from '../../src/stores/notebook.js'
import { useWorkspaceStore } from '../../src/stores/workspace.js'

const snapshot = (value) => JSON.parse(JSON.stringify(value))
function context(today = '2026-12-02') {
  let id = 0
  return { today, now: '2026-12-02T04:00:00.000Z', nextId: () => `new-${++id}` }
}
function input(overrides = {}) {
  return {
    title: ' 新题 ',
    chapterId: 'ch-search',
    tagIds: [],
    language: 'javascript',
    difficulty: 'medium',
    rawStatement: '',
    description: '给定整数。',
    sampleInput: '',
    sampleOutput: '',
    images: [],
    mergedImage: null,
    wrongCode: '',
    referenceCode: '',
    note: '',
    ...overrides,
  }
}
function run(type, draft, payload, ctx = context()) {
  return handlers[type](draft, { ...payload, commandId: 'click-1' }, ctx)
}

describe('题面识别', () => {
  it('处理括号、编号、多组样例、英文样例和 CRLF，保留样例首行数字及内部格式', () => {
    const raw =
      '求和。\r\n输入说明：两数。\r\n【输入样例1】\r\n5 8\r\n输出样例 1\r\n13\r\n### Sample Input 2\r\n  1   2\r\n[Sample Output 2]: 3\r\n数据范围：0–20'
    expect(parseStatement(raw)).toEqual({
      description: '求和。\n输入说明：两数。',
      sampleInput: '5 8\n\n  1   2',
      sampleOutput: '13\n\n3',
      recognizedSections: ['sampleInput', 'sampleOutput'],
      warnings: [],
    })
  })
  it('无标题时保留正文并报告，样例尾注不混入输出', () => {
    expect(parseStatement('第一行\r\n输出说明：返回值')).toMatchObject({
      description: '第一行\n输出说明：返回值',
      sampleOutput: '',
      recognizedSections: [],
    })
    expect(parseStatement('样例输出\n13\n说明\n忽略这行').sampleOutput).toBe(
      '13',
    )
    expect(
      parseStatement('1. 输入样例（1）\n5 8\n### 输出样例 ###\n13').sampleInput,
    ).toBe('5 8')
  })
})

describe('错题与目录命令', () => {
  let draft
  beforeEach(() => {
    draft = snapshot(fixture)
  })

  it('创建空笔记及零标签的题，使用注入的本地日，忽略题外字段', () => {
    const initial = input({
      wrongCode: '  return x;\n',
      mastery: 'mastered',
      dirty: true,
    })
    const result = run(
      'notebook.createQuestion',
      draft,
      { input: initial },
      context('2026-12-31'),
    )
    expect(result).toMatchObject({
      ok: true,
      value: {
        changedIds: ['new-1'],
        data: {
          id: 'new-1',
          title: '新题',
          note: '',
          tagIds: [],
          nextReviewDate: '2027-01-01',
          mastery: 'weak',
          favorite: false,
          createdAt: '2026-12-02T04:00:00.000Z',
          wrongCode: '  return x;\n',
        },
      },
    })
    expect(result.value.data).not.toHaveProperty('dirty')
    expect(draft.revision).toBe(fixture.revision)
  })

  it('只截图可以提交，非法章节、名称、标签、代码限长会定位字段', () => {
    const dataUrl = 'data:image/png;base64,iVBORw0KGgo='
    const images = [{ id: 'img1', dataUrl, width: 1, height: 1, order: 0 }]
    expect(
      validateNotebookInput(input({ description: '', images }), draft),
    ).toEqual({})
    expect(isScreenshotUrl('data:image/svg+xml;base64,AAAA')).toBe(false)
    expect(isScreenshotUrl('data:image/png;base64,a')).toBe(false)
    const result = run('notebook.createQuestion', draft, {
      input: input({
        title: ' ',
        chapterId: 'missing',
        description: '',
        tagIds: ['tag-binary', 'tag-binary'],
        wrongCode: '中'.repeat(20001),
      }),
    })
    expect(result.error.fieldErrors).toMatchObject({
      title: expect.any(String),
      chapterId: expect.any(String),
      description: expect.any(String),
      tagIds: expect.any(String),
      wrongCode: expect.any(String),
    })
    expect(draft).toEqual(fixture)
    expect(
      validateNotebookInput(input({ title: '🌱'.repeat(100) }), draft),
    ).toEqual({})
    expect(
      validateNotebookInput(input({ title: '🌱'.repeat(101) }), draft),
    ).toHaveProperty('title')
  })

  it('换章节编辑已掌握题仍保留日期、创建时间和历史快照', () => {
    const original = draft.questions.find(
      (question) => question.id === 'q-mastered-01',
    )
    const result = run('notebook.updateQuestion', draft, {
      questionId: original.id,
      input: input({ chapterId: 'ch-stack' }),
    })
    expect(result.value.data).toMatchObject({
      chapterId: 'ch-stack',
      mastery: 'mastered',
      nextReviewDate: null,
      favorite: original.favorite,
      createdAt: original.createdAt,
    })
    expect(draft.reviewLogs).toEqual(fixture.reviewLogs)
    expect(
      run('notebook.updateQuestion', draft, {
        questionId: 'missing',
        input: input(),
      }).error.code,
    ).toBe('NOT_FOUND')
  })

  it('课程与章节去重，标签复用规范 ID，不允许删除引用目录', () => {
    const ctx = context()
    const course = run(
      'directory.create',
      draft,
      { kind: 'course', name: ' Graph ', color: '#6156D9' },
      ctx,
    )
    const courseId = course.value.data.id
    expect(
      run(
        'directory.create',
        draft,
        { kind: 'course', name: 'graph', color: '#6156D9' },
        ctx,
      ).error.code,
    ).toBe('DUPLICATE_NAME')
    const chapter = run(
      'directory.create',
      draft,
      { kind: 'chapter', name: ' Intro ', courseId },
      ctx,
    )
    const chapterId = chapter.value.data.id
    expect(
      run(
        'directory.create',
        draft,
        { kind: 'chapter', name: 'intro', courseId },
        ctx,
      ).error.code,
    ).toBe('DUPLICATE_NAME')
    const tag = run(
      'directory.create',
      draft,
      { kind: 'tag', name: 'Boundary' },
      ctx,
    )
    expect(
      run('directory.create', draft, { kind: 'tag', name: ' boundary ' }, ctx)
        .value,
    ).toEqual({ data: tag.value.data, changedIds: [] })
    expect(
      run(
        'directory.rename',
        draft,
        { kind: 'tag', name: ' 边界条件 ', id: tag.value.data.id },
        ctx,
      ).error.code,
    ).toBe('DUPLICATE_NAME')
    expect(
      run(
        'directory.rename',
        draft,
        { kind: 'chapter', name: 'Trees', id: chapterId },
        ctx,
      ).value.data.name,
    ).toBe('Trees')
    expect(
      run('directory.delete', draft, { kind: 'course', id: courseId }).error
        .code,
    ).toBe('REFERENCE_IN_USE')
    expect(
      run('directory.delete', draft, { kind: 'chapter', id: 'ch-search' }).error
        .code,
    ).toBe('REFERENCE_IN_USE')
    expect(
      run('directory.delete', draft, { kind: 'tag', id: 'tag-binary' }).error
        .code,
    ).toBe('REFERENCE_IN_USE')
    draft.questions = []
    expect(
      run('directory.delete', draft, { kind: 'tag', id: 'tag-binary' }).error
        .code,
    ).toBe('REFERENCE_IN_USE')
    expect(
      run('directory.delete', draft, { kind: 'chapter', id: chapterId }).ok,
    ).toBe(true)
    expect(
      run('directory.delete', draft, { kind: 'course', id: courseId }).ok,
    ).toBe(true)
    expect(
      run('directory.delete', draft, { kind: 'tag', id: tag.value.data.id }).ok,
    ).toBe(true)
  })

  it('删除题目只清理关联复习日志和训练源字段，返回所有受影响的 ID', () => {
    const questionId = fixture.reviewLogs[0].questionId
    draft.practiceLogs[0].sourceQuestionId = questionId
    const previousLogs = snapshot(draft.practiceLogs)
    const result = run('notebook.deleteQuestion', draft, { questionId })
    expect(result.value.changedIds).toEqual(
      expect.arrayContaining([
        questionId,
        fixture.reviewLogs[0].id,
        previousLogs[0].id,
      ]),
    )
    expect(draft.questions.some((question) => question.id === questionId)).toBe(
      false,
    )
    expect(draft.reviewLogs.every((log) => log.questionId !== questionId)).toBe(
      true,
    )
    expect(draft.practiceLogs).toEqual(
      previousLogs.map((log) =>
        log.sourceQuestionId === questionId
          ? { ...log, sourceQuestionId: null }
          : log,
      ),
    )
  })

  it('收藏写入只改变收藏和更新时间，支持合法的 false', () => {
    const question = draft.questions[0]
    const nextReviewDate = question.nextReviewDate
    expect(
      run('notebook.setFavorite', draft, {
        questionId: question.id,
        value: !question.favorite,
      }).ok,
    ).toBe(true)
    expect(question.nextReviewDate).toBe(nextReviewDate)
    expect(
      run('notebook.setFavorite', draft, {
        questionId: question.id,
        value: false,
      }).value.data.favorite,
    ).toBe(false)
    expect(
      run('notebook.setFavorite', draft, {
        questionId: question.id,
        value: 'false',
      }).error.code,
    ).toBe('VALIDATION_ERROR')
  })
})

describe('URL 筛选与 notebook 门面', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('白名单移除无效 ID、枚举、数组和非筛选字段，还原合法筛选', () => {
    const { filter, warnings } = parseNotebookQuery(
      {
        q: ' 二分 ',
        courseId: 'course-ds',
        chapterId: ['ch-search'],
        tagIds: 'tag-binary,missing,tag-binary,tag-stack',
        mastery: 'learning',
        sort: 'review-asc',
        favorite: 'true',
        note: '不要进入 URL',
      },
      fixture,
    )
    expect(warnings).toHaveLength(2)
    const query = serializeNotebookFilter(filter)
    expect(query).toEqual({
      q: '二分',
      courseId: 'course-ds',
      tagIds: 'tag-binary,tag-stack',
      mastery: 'learning',
      sort: 'review-asc',
      favorite: '1',
    })
    expect(parseNotebookQuery(query, fixture).filter).toEqual(filter)
  })

  it('标签 OR、课程状态关键词 AND、默认数据计数和空日期排序', () => {
    const workspace = useWorkspaceStore()
    const readFixture = vi
      .spyOn(Storage.prototype, 'getItem')
      .mockImplementation((key) =>
        key === STORAGE_KEY ? JSON.stringify(fixture) : null,
      )
    try {
      expect(workspace.initialize().ok).toBe(true)
    } finally {
      readFixture.mockRestore()
    }
    const store = useNotebookStore()
    const db = workspace.db
    const selection = (query) =>
      store
        .filterQuestions(parseNotebookQuery(query, db).filter)
        .map(({ id }) => id)
    expect(
      selection({
        tagIds: 'tag-binary,tag-stack',
        q: '数据结构',
        sort: 'review-asc',
      }),
    ).toEqual(['q-stack-01', 'q-binary-01', 'q-mastered-01'])
    expect(
      selection({
        tagIds: 'tag-binary,tag-stack',
        courseId: 'course-ds',
        mastery: 'learning',
        q: '栈',
      }),
    ).toEqual(['q-stack-01'])
    expect(
      selection({
        tagIds: 'tag-binary,tag-stack',
        chapterId: 'ch-stack',
        mastery: 'mastered',
      }),
    ).toEqual([])
    expect(store.chapterCounts['ch-search']).toBe(2)
    expect(store.tagCounts['tag-binary']).toBe(2)
  })

  it('准确转发命令参数、revision 和同一 commandId，返回 D 的原结果', async () => {
    const workspace = useWorkspaceStore()
    const failed = {
      ok: false,
      error: { code: 'STORAGE_FULL', message: '配额不足', retryable: true },
    }
    const execute = vi.spyOn(workspace, 'execute').mockResolvedValue(failed)
    const store = useNotebookStore()
    const record = input()
    await expect(store.createQuestion(record, 'submit-1')).resolves.toBe(failed)
    await expect(store.createQuestion(record, 'submit-1')).resolves.toBe(failed)
    expect(execute).toHaveBeenCalledTimes(2)
    expect(execute).toHaveBeenLastCalledWith(
      'notebook.createQuestion',
      { input: record, commandId: 'submit-1' },
      { expectedRevision: workspace.revision },
    )
    await store.createChapter({ name: '图', courseId: 'course-ds' }, 'submit-2')
    expect(execute).toHaveBeenLastCalledWith(
      'directory.create',
      {
        kind: 'chapter',
        name: '图',
        courseId: 'course-ds',
        commandId: 'submit-2',
      },
      { expectedRevision: workspace.revision },
    )
  })

  it('三道本地编程题关联公共目录且保留待审核状态', () => {
    expect(exercises).toHaveLength(3)
    expect(new Set(exercises.map((item) => item.id)).size).toBe(3)
    for (const exercise of exercises) {
      expect(exercise).toMatchObject({
        verified: false,
        sourceType: 'local',
        referenceCode: expect.any(String),
      })
      expect(catalog.chapters.some(({ id }) => id === exercise.chapterId)).toBe(
        true,
      )
      expect(exercise.tagIds.length).toBeGreaterThan(0)
      expect(
        exercise.tagIds.every((tag) =>
          catalog.tags.some(({ id }) => id === tag),
        ),
      ).toBe(true)
    }
  })
})
