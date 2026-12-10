import { beforeEach, describe, expect, it } from 'vitest'
import { fixtureDb, jsonFile } from './fixture.js'
import { STORAGE_KEY } from '../../src/domain/constants.js'
import {
  validateDatabase,
  validateExercise,
  validateQuestionInput,
} from '../../src/domain/validation.js'
import { load, save } from '../../src/services/persistence.js'
import {
  createImportPreview,
  resolveImportPreview,
} from '../../src/services/importService.js'

// Real 1x1 PNG, JPEG and WebP data URLs produced by a browser canvas encoder.
const PNG =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a7X8AAAAASUVORK5CYII='
const JPEG =
  'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/4gHYSUNDX1BST0ZJTEUAAQEAAAHIAAAAAAQwAABtbnRyUkdCIFhZWiAH4AABAAEAAAAAAABhY3NwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQAA9tYAAQAAAADTLQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAlkZXNjAAAA8AAAACRyWFlaAAABFAAAABRnWFlaAAABKAAAABRiWFlaAAABPAAAABR3dHB0AAABUAAAABRyVFJDAAABZAAAAChnVFJDAAABZAAAAChiVFJDAAABZAAAAChjcHJ0AAABjAAAADxtbHVjAAAAAAAAAAEAAAAMZW5VUwAAAAgAAAAcAHMAUgBHAEJYWVogAAAAAAAAb6IAADj1AAADkFhZWiAAAAAAAABimQAAt4UAABjaWFlaIAAAAAAAACSgAAAPhAAAts9YWVogAAAAAAAA9tYAAQAAAADTLXBhcmEAAAAAAAQAAAACZmYAAPKnAAANWQAAE9AAAApbAAAAAAAAAABtbHVjAAAAAAAAAAEAAAAMZW5VUwAAACAAAAAcAEcAbwBvAGcAbABlACAASQBuAGMALgAgADIAMAAxADb/2wBDAAMCAgMCAgMDAwMEAwMEBQgFBQQEBQoHBwYIDAoMDAsKCwsNDhIQDQ4RDgsLEBYQERMUFRUVDA8XGBYUGBIUFRT/2wBDAQMEBAUEBQkFBQkUDQsNFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBT/wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAj/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAABwn/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwCdAAYqm//Z'
const WEBP =
  'data:image/webp;base64,UklGRiICAABXRUJQVlA4WAoAAAAgAAAAAAAAAAAASUNDUMgBAAAAAAHIAAAAAAQwAABtbnRyUkdCIFhZWiAH4AABAAEAAAAAAABhY3NwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQAA9tYAAQAAAADTLQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAlkZXNjAAAA8AAAACRyWFlaAAABFAAAABRnWFlaAAABKAAAABRiWFlaAAABPAAAABR3dHB0AAABUAAAABRyVFJDAAABZAAAAChnVFJDAAABZAAAAChiVFJDAAABZAAAAChjcHJ0AAABjAAAADxtbHVjAAAAAAAAAAEAAAAMZW5VUwAAAAgAAAAcAHMAUgBHAEJYWVogAAAAAAAAb6IAADj1AAADkFhZWiAAAAAAAABimQAAt4UAABjaWFlaIAAAAAAAACSgAAAPhAAAts9YWVogAAAAAAAA9tYAAQAAAADTLXBhcmEAAAAAAAQAAAACZmYAAPKnAAANWQAAE9AAAApbAAAAAAAAAABtbHVjAAAAAAAAAAEAAAAMZW5VUwAAACAAAAAcAEcAbwBvAGcAbABlACAASQBuAGMALgAgADIAMAAxADZWUDggNAAAAPABAJ0BKgEAAQAAwBIloAJ0ugH4AARMAAD++iGX/3eb9p69p6/qZ//rRz9dE/1o5/6ysAA='

const CONTENT = {
  rawStatement: '\t原题面第一行\n\n  第二行  \n',
  description: '\n  题面说明\n\n',
  sampleInput: '  1 2 3\n',
  sampleOutput: '\t42\n',
  wrongCode: '  return -1;\n',
  referenceCode: '\n\treturn 0;\n',
  note: '  手写笔记\n',
}

function withImage(dataUrl) {
  const db = fixtureDb()
  db.questions[0].images = [
    { id: 'img-g2', dataUrl, width: 1, height: 1, order: 0 },
  ]
  return db
}

function contentDb() {
  const db = fixtureDb()
  Object.assign(db.questions[0], CONTENT)
  db.reviewLogs[0].answerCode = '  return -1;\n'
  db.reviewLogs[0].questionTitleSnapshot = '  二分查找  \n'
  db.practiceLogs[0].submittedCode = '  return 0;\n'
  db.practiceLogs[0].exerciseSnapshot.referenceCode = '\treturn mid;\n'
  db.exercises[0].referenceCode = '\n  return mid;\n'
  db.exercises[0].explanation = '  解析第一行\n\n'
  return db
}

describe('G2-01 content text keeps its exact original whitespace', () => {
  it('returns the original strings from validateDatabase, not trimmed copies', () => {
    const result = validateDatabase(contentDb())
    expect(result.ok).toBe(true)
    const question = result.value.questions[0]
    for (const [key, value] of Object.entries(CONTENT))
      expect(question[key]).toBe(value)
    expect(result.value.reviewLogs[0].answerCode).toBe('  return -1;\n')
    expect(result.value.reviewLogs[0].questionTitleSnapshot).toBe(
      '  二分查找  \n',
    )
    expect(result.value.practiceLogs[0].submittedCode).toBe('  return 0;\n')
    expect(result.value.practiceLogs[0].exerciseSnapshot.referenceCode).toBe(
      '\treturn mid;\n',
    )
    expect(result.value.exercises[0].explanation).toBe('  解析第一行\n\n')
  })

  it('keeps editor input and exercise content verbatim', () => {
    const db = fixtureDb()
    const input = validateQuestionInput(
      Object.fromEntries(
        Object.entries(db.questions[0]).filter(
          ([key]) =>
            ![
              'id',
              'favorite',
              'mastery',
              'nextReviewDate',
              'createdAt',
              'updatedAt',
            ].includes(key),
        ),
      ),
      db,
    )
    expect(input.ok).toBe(true)
    const withWhitespace = validateQuestionInput(
      { ...input.value, ...CONTENT },
      db,
    )
    expect(withWhitespace.ok).toBe(true)
    for (const [key, value] of Object.entries(CONTENT))
      expect(withWhitespace.value[key]).toBe(value)

    const exercise = validateExercise({
      ...db.exercises[0],
      referenceCode: '\treturn mid;\n',
      explanation: '  解析第一行\n\n',
    })
    expect(exercise.ok).toBe(true)
    expect(exercise.value.referenceCode).toBe('\treturn mid;\n')
    expect(exercise.value.explanation).toBe('  解析第一行\n\n')
  })

  it('still rejects blank required code, oversized text and invalid enums', () => {
    const blankCode = contentDb()
    blankCode.reviewLogs[0].answerCode = '  \n\t '
    expect(validateDatabase(blankCode).ok).toBe(false)

    const blankSubmitted = contentDb()
    blankSubmitted.practiceLogs[0].submittedCode = '\n  '
    expect(validateDatabase(blankSubmitted).ok).toBe(false)

    const oversized = contentDb()
    oversized.questions[0].note = 'x'.repeat(10001)
    expect(validateDatabase(oversized).ok).toBe(false)

    const badEnum = contentDb()
    badEnum.reviewLogs[0].rating = 'unknown'
    const enumResult = validateDatabase(badEnum)
    expect(enumResult.ok).toBe(false)
    expect(enumResult.error.fieldErrors['reviewLogs[0].rating']).toBeTruthy()

    // A rejected draft must never be persisted.
    localStorage.clear()
    const failed = save(blankCode, 0)
    expect(failed.ok).toBe(false)
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull()
  })

  it('keeps directory names on their own rules instead of the content reader', () => {
    const db = fixtureDb()
    db.courses[0].name = '  数据结构  '
    const accepted = validateDatabase(db)
    expect(accepted.ok).toBe(true)
    expect(accepted.value.courses[0].name).toBe('  数据结构  ')

    const duplicate = fixtureDb()
    duplicate.courses[0].name = '数据结构'
    duplicate.courses.push({
      id: 'course-extra',
      name: '  数据结构  ',
      color: '#123456',
      createdAt: '2026-12-02T00:00:00.000Z',
    })
    const result = validateDatabase(duplicate)
    expect(result.ok).toBe(false)
    expect(result.error.fieldErrors['courses[1].name']).toBeTruthy()
  })
})

describe('G2-02 malformed base directories return a Result', () => {
  const slots = ['courses', 'chapters', 'tags']
  const badValues = [
    ['null', null],
    ['string', 'oops'],
    ['array', []],
  ]

  for (const slot of slots)
    for (const [label, value] of badValues)
      it(`does not throw for ${slot}[0] = ${label}`, () => {
        const db = fixtureDb()
        db[slot][0] = value
        let result
        expect(() => {
          result = validateDatabase(db)
        }).not.toThrow()
        expect(result.ok).toBe(false)
        expect(result.error.code).toBeTruthy()
      })

  it('reports field errors for missing, numeric and empty directory names', () => {
    for (const name of [undefined, 123, '']) {
      const db = fixtureDb()
      if (name === undefined) delete db.courses[0].name
      else db.courses[0].name = name
      let result
      expect(() => {
        result = validateDatabase(db)
      }).not.toThrow()
      expect(result.ok).toBe(false)
      expect(result.error.fieldErrors['courses[0].name']).toBeTruthy()
    }
  })

  it('keeps rejecting unknown references and duplicate ids', () => {
    const unknownCourse = fixtureDb()
    unknownCourse.chapters[0].courseId = 'course-missing'
    expect(validateDatabase(unknownCourse).ok).toBe(false)

    const unknownChapter = fixtureDb()
    unknownChapter.questions[0].chapterId = 'chapter-missing'
    expect(validateDatabase(unknownChapter).ok).toBe(false)

    const unknownTag = fixtureDb()
    unknownTag.questions[0].tagIds = ['tag-missing']
    expect(validateDatabase(unknownTag).ok).toBe(false)

    const duplicateId = fixtureDb()
    duplicateId.tags[1].id = duplicateId.tags[0].id
    expect(validateDatabase(duplicateId).ok).toBe(false)
  })

  it('keeps the damaged raw snapshot and rejects it as an import file', async () => {
    localStorage.clear()
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ ...fixtureDb(), chapters: [null] }),
    )
    const before = localStorage.getItem(STORAGE_KEY)
    expect(load().ok).toBe(false)
    expect(localStorage.getItem(STORAGE_KEY)).toBe(before)

    const damaged = fixtureDb()
    damaged.chapters[0] = null
    const preview = await createImportPreview(jsonFile(damaged), fixtureDb())
    expect(preview.ok).toBe(false)
    expect(localStorage.getItem(STORAGE_KEY)).toBe(before)
  })
})

describe('G2-05 base64 payload validation and image round trip', () => {
  beforeEach(() => localStorage.clear())

  it('accepts real PNG, JPEG and WebP data URLs', () => {
    for (const url of [PNG, JPEG, WEBP]) {
      const result = validateDatabase(withImage(url))
      expect(result.ok).toBe(true)
      expect(result.value.questions[0].images[0].dataUrl).toBe(url)
    }
  })

  it('rejects invalid characters, padding, length, empty body and non-images', () => {
    const invalid = [
      'javascript:alert(1)',
      'data:image/png;base64,',
      'data:image/png;base64,@@@@',
      'data:image/gif;base64,AAAA',
      // length is not a multiple of four
      'data:image/png;base64,AAAAA',
      // padding is present but the body length does not require it
      'data:image/png;base64,AAAA=',
      // '=' appears inside the payload
      'data:image/png;base64,AA=A',
    ]
    for (const url of invalid) {
      const result = validateDatabase(withImage(url))
      expect(result.ok).toBe(false)
      expect(
        result.error.fieldErrors['questions[0].images[0].dataUrl'],
      ).toBeTruthy()
    }
  })

  it('rejects an image larger than the stored character limit', () => {
    const oversized = `data:image/png;base64,${'A'.repeat(8 * 1024 * 1024)}`
    const result = validateDatabase(withImage(oversized))
    expect(result.ok).toBe(false)
    expect(
      result.error.fieldErrors['questions[0].images[0].dataUrl'],
    ).toBeTruthy()
  })

  it('keeps a valid PNG unchanged through save, load, preview and resolve', async () => {
    const db = withImage(PNG)
    expect(save(db, 0).ok).toBe(true)
    const written = localStorage.getItem(STORAGE_KEY)
    const loaded = load()
    expect(loaded.ok).toBe(true)
    expect(loaded.value.questions[0].images[0].dataUrl).toBe(PNG)

    const preview = await createImportPreview(jsonFile(db), db)
    expect(preview.ok).toBe(true)
    const resolved = resolveImportPreview(preview.value.previewId, 0)
    expect(resolved.ok).toBe(true)
    expect(resolved.value.questions[0].images[0].dataUrl).toBe(PNG)
    expect(localStorage.getItem(STORAGE_KEY)).toBe(written)
  })
})
