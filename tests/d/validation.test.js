import { describe, expect, it } from 'vitest'
import { fixtureDb } from './fixture.js'
import {
  validateDatabase,
  validateQuestionInput,
  validateExercise,
} from '../../src/domain/validation.js'

describe('schema4 validation', () => {
  it('accepts the frozen fixture unchanged', () => {
    expect(validateDatabase(fixtureDb()).ok).toBe(true)
  })

  it('rejects mastered questions with a review date', () => {
    const db = fixtureDb()
    db.questions[2].nextReviewDate = '2026-12-03'
    const result = validateDatabase(db)
    expect(result.ok).toBe(false)
    expect(result.error.fieldErrors['questions[2].nextReviewDate']).toBeTruthy()
  })

  it('rejects legacy V2 fields and multiple note sources', () => {
    const db = fixtureDb()
    db.questions[0].errorType = 'boundary'
    db.questions[0].summary = '旧总结'
    const result = validateDatabase(db)
    expect(result.ok).toBe(false)
    expect(result.error.fieldErrors['questions[0].errorType']).toBeTruthy()
    expect(result.error.fieldErrors['questions[0].summary']).toBeTruthy()
  })

  it('rejects orphan tags and duplicate ids', () => {
    const db = fixtureDb()
    db.questions[0].tagIds.push('tag-missing')
    db.questions[1].id = db.questions[0].id
    const result = validateDatabase(db)
    expect(result.ok).toBe(false)
    expect(result.error.fieldErrors['questions[0].tagIds']).toBeTruthy()
    expect(result.error.fieldErrors['questions[1].id']).toBeTruthy()
  })

  it('rejects invalid image data urls while allowing none', () => {
    const db = fixtureDb()
    db.questions[0].images = [
      {
        id: 'img-1',
        dataUrl: 'javascript:alert(1)',
        width: 10,
        height: 10,
        order: 0,
      },
    ]
    const result = validateDatabase(db)
    expect(result.ok).toBe(false)
    expect(
      result.error.fieldErrors['questions[0].images[0].dataUrl'],
    ).toBeTruthy()
  })

  it('keeps isCorrect null in practice logs', () => {
    const db = fixtureDb()
    db.practiceLogs[0].isCorrect = true
    const result = validateDatabase(db)
    expect(result.ok).toBe(false)
    expect(result.error.fieldErrors['practiceLogs[0].isCorrect']).toBeTruthy()
  })

  it('rejects duplicate review sessions and practice attempts', () => {
    const db = fixtureDb()
    db.reviewLogs.push({ ...db.reviewLogs[0], id: 'review-02' })
    db.practiceLogs.push({ ...db.practiceLogs[0], id: 'practice-04' })
    const result = validateDatabase(db)
    expect(result.ok).toBe(false)
    expect(result.error.fieldErrors['reviewLogs[1].sessionId']).toBeTruthy()
    expect(result.error.fieldErrors['practiceLogs[3].attemptId']).toBeTruthy()
  })

  it('validates QuestionInput with field errors for the editor', () => {
    const db = fixtureDb()
    const source = db.questions[0]
    const validInput = Object.fromEntries(
      Object.entries(source).filter(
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
    )
    expect(validateQuestionInput(validInput, db).ok).toBe(true)
    const bad = { ...validInput, chapterId: 'missing', note: 'x'.repeat(10001) }
    const result = validateQuestionInput(bad, db)
    expect(result.ok).toBe(false)
    expect(result.error.fieldErrors['input.chapterId']).toBeTruthy()
    expect(result.error.fieldErrors['input.note']).toBeTruthy()
  })

  it('rejects multiple-choice exercise fields', () => {
    const db = fixtureDb()
    const exercise = { ...db.exercises[0], type: 'choice', options: [] }
    const result = validateExercise(exercise, {
      catalog: db,
      path: 'member-x[0]',
    })
    expect(result.ok).toBe(false)
    expect(result.error.fieldErrors['member-x[0].type']).toBeTruthy()
  })
})
