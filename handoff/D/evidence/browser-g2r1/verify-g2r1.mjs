import fs from 'node:fs'
import path from 'node:path'

const { chromium } =
  await import('file:///C:/Users/26331/AppData/Local/npm-cache/_npx/e058441c325e062a/node_modules/playwright-core/index.mjs')

const REPO = 'C:/Users/26331/WorkBuddy/2026-12-02-19-13-16/codereview-vue'
const FIXTURE_PATH = path.join(
  REPO,
  'team/07_冻结接口与联调/fixture.schema4.json',
)
const OUT_DIR =
  'C:/Users/26331/WorkBuddy/2026-12-02-19-39-02/.workbuddy/tmp/g2r1-integration/browser'
const STORAGE_KEY = 'codereview.db.v4'
const BASE = 'http://127.0.0.1:5193'
const fixture = JSON.parse(fs.readFileSync(FIXTURE_PATH, 'utf8'))
fs.mkdirSync(OUT_DIR, { recursive: true })

const results = []
const pageErrors = []
function record(name, pass, detail = '') {
  results.push({ name, pass, detail })
  console.log(
    `${pass ? 'PASS' : 'FAIL'} ${name}${detail ? ` :: ${detail}` : ''}`,
  )
}
function watch(page, label) {
  page.on('console', (msg) => {
    if (
      msg.type() === 'error' &&
      !msg.text().includes('favicon') &&
      !msg.text().includes('Failed to load resource')
    )
      pageErrors.push(`${label}: ${msg.text()}`)
  })
  page.on('pageerror', (error) => pageErrors.push(`${label}: ${error.message}`))
}
function readDb(page) {
  return page.evaluate(
    (key) => JSON.parse(localStorage.getItem(key)),
    STORAGE_KEY,
  )
}
async function seed(page) {
  await page.goto(BASE, { waitUntil: 'domcontentloaded' })
  await page.evaluate(
    ({ key, value }) => localStorage.setItem(key, JSON.stringify(value)),
    { key: STORAGE_KEY, value: fixture },
  )
  await page.reload({ waitUntil: 'domcontentloaded' })
}

const browser = await chromium.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  args: ['--no-sandbox'],
})

// A. Editor keeps exact whitespace through save and reload.
try {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
  })
  const page = await context.newPage()
  watch(page, 'editor')
  await seed(page)
  await page.goto(`${BASE}/#/notebook/new`, { waitUntil: 'domcontentloaded' })
  await page.locator('#notebook-title').waitFor()
  // B normalises the title's surrounding spaces; G2-01 only requires content
  // fields (description, code, note) to keep their exact original text.
  const title = '换行原文题'
  const description = '\n  第一行\n\n  第二行  \n'
  const wrongCode = '  return -1;\n'
  const referenceCode = '\n\treturn 0;\n'
  const note = '  手写笔记\n'
  await page.locator('#notebook-title').fill(title)
  await page.locator('#notebook-chapter').selectOption('ch-search')
  await page.locator('#notebook-description').fill(description)
  await page.locator('textarea[aria-label="错误代码（选填）"]').fill(wrongCode)
  await page
    .locator('textarea[aria-label="参考代码（选填）"]')
    .fill(referenceCode)
  await page.locator('#notebook-note').fill(note)
  await page.getByRole('button', { name: '保存错题' }).click()
  await page.waitForFunction(
    (key) => JSON.parse(localStorage.getItem(key)).questions.length === 4,
    STORAGE_KEY,
    { timeout: 15000 },
  )
  let db = await readDb(page)
  const saved = db.questions.at(-1)
  record(
    'editor keeps title',
    saved.title === title,
    JSON.stringify(saved.title),
  )
  record(
    'editor keeps description newlines',
    saved.description === description,
    JSON.stringify(saved.description),
  )
  record(
    'editor keeps wrongCode indentation/newline',
    saved.wrongCode === wrongCode,
    JSON.stringify(saved.wrongCode),
  )
  record(
    'editor keeps referenceCode tab/newline',
    saved.referenceCode === referenceCode,
    JSON.stringify(saved.referenceCode),
  )
  record(
    'editor keeps note whitespace',
    saved.note === note,
    JSON.stringify(saved.note),
  )
  await page.reload({ waitUntil: 'domcontentloaded' })
  db = await readDb(page)
  const reloaded = db.questions.at(-1)
  record(
    'editor content survives reload',
    reloaded.wrongCode === wrongCode &&
      reloaded.note === note &&
      reloaded.description === description &&
      reloaded.title === title,
    JSON.stringify({ title: reloaded.title, note: reloaded.note }),
  )
  await page.screenshot({
    path: path.join(OUT_DIR, 'editor-reload.png'),
    fullPage: true,
  })
  await context.close()
} catch (error) {
  record('editor scenario', false, error.message)
}

// B. Review keeps exact answer code through submit and reload.
try {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
  })
  const page = await context.newPage()
  watch(page, 'review')
  await seed(page)
  await page.goto(`${BASE}/#/review`, { waitUntil: 'domcontentloaded' })
  await page.getByRole('heading', { name: '开始复习' }).waitFor()
  await page.getByRole('button', { name: '自由复习' }).click()
  await page.getByRole('button', { name: '开始复习' }).click()
  const answer = page.locator('textarea[aria-label="重新作答"]')
  await answer.waitFor()
  const answerCode = '  return -1;\n'
  await answer.fill(answerCode)
  await page.getByRole('button', { name: '查看参考实现' }).click()
  await page.getByRole('button', { name: '不熟练' }).click()
  await page.getByRole('button', { name: '提交状态' }).click()
  await page.waitForFunction(
    (key) => JSON.parse(localStorage.getItem(key)).reviewLogs.length === 2,
    STORAGE_KEY,
    { timeout: 15000 },
  )
  let db = await readDb(page)
  record(
    'review keeps answerCode exactly',
    db.reviewLogs.at(-1).answerCode === answerCode,
    JSON.stringify(db.reviewLogs.at(-1).answerCode),
  )
  record(
    'review writes expected rating',
    db.reviewLogs.at(-1).rating === 'uncertain',
    db.reviewLogs.at(-1).rating,
  )
  await page.reload({ waitUntil: 'domcontentloaded' })
  db = await readDb(page)
  record(
    'review log survives reload',
    db.reviewLogs.at(-1).answerCode === answerCode,
    '',
  )
  await page.screenshot({
    path: path.join(OUT_DIR, 'review-reload.png'),
    fullPage: true,
  })
  await context.close()
} catch (error) {
  record('review scenario', false, error.message)
}

// C. Practice keeps exact submitted code and the shipped bank is usable.
try {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
  })
  const page = await context.newPage()
  watch(page, 'practice')
  await seed(page)
  await page.goto(`${BASE}/#/practice`, { waitUntil: 'domcontentloaded' })
  const startButtons = page.getByRole('button', { name: '开始训练' })
  await startButtons.first().waitFor({ timeout: 15000 })
  record(
    'practice bank lists shipped exercises',
    (await startButtons.count()) >= 3,
    String(await startButtons.count()),
  )
  await startButtons.first().click()
  const codeEditor = page.locator('textarea[aria-label="训练代码"]')
  await codeEditor.waitFor()
  const submittedCode = '  return 0;\n'
  await codeEditor.fill(submittedCode)
  await page.getByRole('button', { name: '查看参考实现' }).click()
  await page.getByRole('button', { name: '部分理解' }).click()
  await page.getByRole('button', { name: '提交状态' }).click()
  await page.waitForFunction(
    (key) => JSON.parse(localStorage.getItem(key)).practiceLogs.length === 4,
    STORAGE_KEY,
    { timeout: 15000 },
  )
  let db = await readDb(page)
  const log = db.practiceLogs.at(-1)
  record(
    'practice keeps submittedCode exactly',
    log.submittedCode === submittedCode,
    JSON.stringify(log.submittedCode),
  )
  record(
    'practice keeps isCorrect null',
    log.isCorrect === null,
    String(log.isCorrect),
  )
  record(
    'practice keeps selfRating',
    log.selfRating === 'partial',
    log.selfRating,
  )
  await page.reload({ waitUntil: 'domcontentloaded' })
  db = await readDb(page)
  record(
    'practice log survives reload',
    db.practiceLogs.at(-1).submittedCode === submittedCode,
    '',
  )
  await page.screenshot({
    path: path.join(OUT_DIR, 'practice-reload.png'),
    fullPage: true,
  })
  await context.close()
} catch (error) {
  record('practice scenario', false, error.message)
}

// D. Damaged snapshot recovered through the real backup dialog, no pre-clear.
try {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
  })
  const page = await context.newPage()
  watch(page, 'recovery')
  await page.goto(BASE, { waitUntil: 'domcontentloaded' })
  await page.evaluate(
    (key) => localStorage.setItem(key, '{broken snapshot'),
    STORAGE_KEY,
  )
  await page.reload({ waitUntil: 'domcontentloaded' })
  record(
    'damaged snapshot shows an alert instead of crashing',
    (await page.locator('[role="alert"]').count()) > 0,
    '',
  )
  record(
    'damaged raw string preserved before recovery',
    (await page.evaluate((key) => localStorage.getItem(key), STORAGE_KEY)) ===
      '{broken snapshot',
    '',
  )
  await page.locator('button[aria-label="备份与恢复"]').click()
  await page
    .locator('input[aria-label="选择 JSON 备份"]')
    .setInputFiles(FIXTURE_PATH)
  await page
    .getByRole('heading', { name: /恢复预览/ })
    .waitFor({ timeout: 15000 })
  record(
    'backup preview does not write the library',
    (await page.evaluate((key) => localStorage.getItem(key), STORAGE_KEY)) ===
      '{broken snapshot',
    '',
  )
  await page.getByRole('button', { name: '确认覆盖当前数据' }).click()
  await page.waitForFunction(
    (key) => {
      try {
        const db = JSON.parse(localStorage.getItem(key))
        return db.revision === 1 && db.questions.length === 3
      } catch {
        return false
      }
    },
    STORAGE_KEY,
    { timeout: 15000 },
  )
  record('recovery replaces the damaged snapshot', true)
  await page.reload({ waitUntil: 'domcontentloaded' })
  const db = await readDb(page)
  record(
    'recovered library reloads cleanly',
    db.questions.length === 3 && db.chapters.length === 2,
    '',
  )
  record(
    'initialization error cleared after reload',
    (await page.locator('[role="alert"]').count()) === 0,
    '',
  )
  await page.goto(`${BASE}/#/review`, { waitUntil: 'domcontentloaded' })
  await page.getByRole('heading', { name: '开始复习' }).waitFor()
  record(
    'C review session is reset after importEpoch',
    (await page.getByRole('button', { name: '开始复习' }).count()) === 1 &&
      (await page.locator('textarea[aria-label="重新作答"]').count()) === 0,
    '',
  )
  await page.screenshot({
    path: path.join(OUT_DIR, 'recovery-review-reset.png'),
    fullPage: true,
  })
  await context.close()
} catch (error) {
  record('recovery scenario', false, error.message)
}

// E. A preview created before another tab changes the revision is rejected.
try {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
  })
  const first = await context.newPage()
  const second = await context.newPage()
  watch(first, 'stale-first')
  watch(second, 'stale-second')
  await seed(first)
  await first.locator('button[aria-label="备份与恢复"]').click()
  await first
    .locator('input[aria-label="选择 JSON 备份"]')
    .setInputFiles(FIXTURE_PATH)
  await first
    .getByRole('heading', { name: /恢复预览/ })
    .waitFor({ timeout: 15000 })

  await second.goto(`${BASE}/#/review`, { waitUntil: 'domcontentloaded' })
  await second.getByRole('button', { name: '自由复习' }).click()
  await second.getByRole('button', { name: '开始复习' }).click()
  const answer = second.locator('textarea[aria-label="重新作答"]')
  await answer.waitFor()
  await answer.fill('  return 7;\n')
  await second.getByRole('button', { name: '查看参考实现' }).click()
  await second.getByRole('button', { name: '没掌握' }).click()
  await second.getByRole('button', { name: '提交状态' }).click()
  await second.waitForFunction(
    (key) => JSON.parse(localStorage.getItem(key)).revision === 1,
    STORAGE_KEY,
    { timeout: 15000 },
  )

  await first.getByRole('button', { name: '确认覆盖当前数据' }).click()
  const alert = first.locator('[role="alert"]').first()
  await alert.waitFor({ timeout: 15000 })
  const text = (await alert.innerText()).trim()
  record(
    'stale preview is rejected with an error',
    /变化|重新|刷新/.test(text),
    text,
  )
  const after = await readDb(first)
  record(
    'stale rejection keeps the later library',
    after.revision === 1 && after.reviewLogs.length === 2,
    JSON.stringify({ revision: after.revision, logs: after.reviewLogs.length }),
  )
  await first.screenshot({
    path: path.join(OUT_DIR, 'stale-preview.png'),
    fullPage: true,
  })
  await context.close()
} catch (error) {
  record('stale preview scenario', false, error.message)
}

record(
  'no unexpected browser JS errors',
  pageErrors.length === 0,
  JSON.stringify(pageErrors),
)
await browser.close()
fs.writeFileSync(
  path.join(OUT_DIR, 'results.json'),
  JSON.stringify({ base: BASE, results, pageErrors }, null, 2),
)
console.log(
  `\n${results.filter((item) => item.pass).length}/${results.length} checks passed`,
)
if (results.some((item) => !item.pass)) process.exitCode = 1
