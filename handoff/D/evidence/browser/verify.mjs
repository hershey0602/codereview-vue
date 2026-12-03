import { chromium } from 'playwright-core'
import fs from 'node:fs'
import path from 'node:path'

const repo = 'C:/Users/26331/WorkBuddy/2026-12-02-19-13-16/codereview-vue'
const outDir = path.join(repo, 'handoff/D/evidence/browser')
const storageKey = 'codereview.db.v4'
const baseUrl = 'http://127.0.0.1:4173'
const fixture = JSON.parse(
  fs.readFileSync(
    path.join(repo, 'team/07_冻结接口与联调/fixture.schema4.json'),
    'utf8',
  ),
)
fs.mkdirSync(outDir, { recursive: true })

const browser = await chromium.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  args: ['--no-sandbox'],
})

const results = []
const consoleErrors = []
function record(name, pass, detail = '') {
  results.push({ name, pass, detail })
  console.log(
    `${pass ? 'PASS' : 'FAIL'} ${name}${detail ? ` :: ${detail}` : ''}`,
  )
}
function collectErrors(page, label) {
  page.on('console', (msg) => {
    if (
      msg.type() === 'error' &&
      !msg.text().includes('favicon') &&
      !msg.text().includes('Failed to load resource')
    )
      consoleErrors.push(`${label}: ${msg.text()}`)
  })
  page.on('pageerror', (error) =>
    consoleErrors.push(`${label}: ${error.message}`),
  )
}
async function newContext(viewport, db) {
  const context = await browser.newContext({ viewport })
  if (db)
    await context.addInitScript(
      ({ key, value }) => localStorage.setItem(key, value),
      { key: storageKey, value: JSON.stringify(db) },
    )
  return context
}
async function horizontalOverflow(page) {
  return page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
    overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
  }))
}
async function unnamedButtons(page) {
  return page.locator('.analytics-view button').evaluateAll((buttons) =>
    buttons
      .map((button, index) => ({
        index,
        text: (button.innerText || '').trim(),
        aria: button.getAttribute('aria-label'),
        title: button.getAttribute('title'),
      }))
      .filter((item) => !item.text && !item.aria && !item.title),
  )
}
async function focusTrail(page, count = 10) {
  const trail = []
  for (let index = 0; index < count; index += 1) {
    await page.keyboard.press('Tab')
    trail.push(
      await page.evaluate(() => {
        const element = document.activeElement
        if (!element) return null
        const style = getComputedStyle(element)
        return {
          tag: element.tagName.toLowerCase(),
          name:
            (element.innerText || '').trim().slice(0, 60) ||
            element.getAttribute('aria-label') ||
            element.getAttribute('title') ||
            '',
          outline: `${style.outlineStyle}/${style.outlineWidth}`,
          shadow: style.boxShadow,
        }
      }),
    )
  }
  return trail
}

try {
  for (const viewport of [
    { width: 375, height: 812 },
    { width: 768, height: 1024 },
    { width: 1440, height: 900 },
  ]) {
    const label = `${viewport.width}x${viewport.height}`
    const context = await newContext(viewport, fixture)
    const page = await context.newPage()
    collectErrors(page, label)
    await page.goto(`${baseUrl}/#/analytics?range=30d`, {
      waitUntil: 'networkidle',
    })
    await page.getByRole('heading', { name: '学习分析' }).waitFor()
    await page.locator('select[aria-label="筛选课程"]').waitFor()

    const overflow = await horizontalOverflow(page)
    record(
      `${label} no horizontal page overflow`,
      !overflow.overflow,
      JSON.stringify(overflow),
    )
    const unnamed = await unnamedButtons(page)
    record(
      `${label} analytics buttons have accessible names`,
      unnamed.length === 0,
      JSON.stringify(unnamed),
    )
    record(
      `${label} fixture metrics render`,
      await page.getByText('66.7%', { exact: true }).first().isVisible(),
    )
    record(
      `${label} activity chart renders`,
      await page.getByRole('heading', { name: '复习与训练趋势' }).isVisible(),
    )

    const dayButton = page.locator('button[aria-label*="2026-12-02"]').first()
    await dayButton.click()
    await page.locator('.day-detail').waitFor()
    const detailText = await page.locator('.day-detail').innerText()
    record(
      `${label} click-through day detail`,
      detailText.includes('当日复习提交') &&
        detailText.includes('当日训练提交') &&
        detailText.includes('当前到期计划'),
    )
    await page.screenshot({
      path: path.join(outDir, `day-detail-${viewport.width}.png`),
      fullPage: true,
    })
    await page.getByRole('button', { name: '关闭明细' }).click()

    await page.getByText('查看数值表', { exact: true }).click()
    record(
      `${label} numeric table available`,
      await page.locator('.activity-card table').isVisible(),
    )
    await page.getByText('查看数值表', { exact: true }).click()

    const tagCard = page
      .locator('.grid section')
      .filter({ hasText: '标签题目分布' })
    const tagButton = tagCard.getByRole('button').first()
    const tagName = (await tagButton.innerText()).trim()
    await tagButton.click()
    await page.waitForFunction(() => location.hash.startsWith('#/notebook'))
    record(`${label} tag trace navigation`, true, `${tagName} -> ${page.url()}`)
    await page.screenshot({
      path: path.join(outDir, `trace-${viewport.width}.png`),
      fullPage: true,
    })
    await context.close()
  }

  {
    const context = await newContext({ width: 1440, height: 900 }, fixture)
    const page = await context.newPage()
    collectErrors(page, 'keyboard')
    await page.goto(`${baseUrl}/#/analytics?range=30d`, {
      waitUntil: 'networkidle',
    })
    await page.locator('select[aria-label="筛选课程"]').waitFor()
    const trail = await focusTrail(page, 10)
    const named = trail.every((item) => item && item.name)
    record(
      'keyboard focus trail has named targets',
      named,
      JSON.stringify(trail),
    )
    const visibleOutline = trail.some(
      (item) =>
        item &&
        (item.outline !== 'none/0px' ||
          (item.shadow && item.shadow !== 'none')),
    )
    record(
      'keyboard focus indicator visible',
      visibleOutline,
      JSON.stringify(
        trail.filter(
          (item) =>
            item &&
            (item.outline !== 'none/0px' ||
              (item.shadow && item.shadow !== 'none')),
        ),
      ),
    )
    const dayButton = page.locator('button[aria-label*="2026-12-02"]').first()
    await dayButton.focus()
    await page.keyboard.press('Enter')
    await page.locator('.day-detail').waitFor()
    record('keyboard Enter activates day detail', true)
    await page.screenshot({
      path: path.join(outDir, 'keyboard-focus.png'),
      fullPage: true,
    })
    await context.close()
  }

  {
    const noMatchDb = structuredClone(fixture)
    noMatchDb.courses.push({
      id: 'course-empty',
      name: '无题课程',
      color: '#123456',
      createdAt: '2026-11-30T04:00:00.000Z',
    })
    for (const log of noMatchDb.practiceLogs)
      log.courseIdSnapshot = 'course-empty'
    const context = await newContext({ width: 1440, height: 900 }, noMatchDb)
    const page = await context.newPage()
    collectErrors(page, 'no-match')
    await page.goto(`${baseUrl}/#/analytics?courseId=course-empty&range=30d`, {
      waitUntil: 'networkidle',
    })
    await page.getByText('没有符合条件的记录', { exact: true }).waitFor()
    record('no-match state rendered', true)
    await page.screenshot({
      path: path.join(outDir, 'no-match-1440.png'),
      fullPage: true,
    })
    await page.getByRole('button', { name: '清除课程筛选' }).click()
    await page.waitForFunction(() => {
      const query = new URLSearchParams(location.hash.split('?')[1] || '')
      return !query.has('courseId')
    })
    record(
      'clear course filter action',
      await page.getByText('66.7%', { exact: true }).first().isVisible(),
      page.url(),
    )
    await context.close()
  }

  for (const viewport of [
    { width: 375, height: 812 },
    { width: 1440, height: 900 },
  ]) {
    const context = await newContext(viewport, null)
    const page = await context.newPage()
    collectErrors(page, `empty-${viewport.width}`)
    await page.goto(`${baseUrl}/#/analytics`, { waitUntil: 'networkidle' })
    await page.getByRole('button', { name: '空白开始' }).click()
    await page.getByText('从第一道错题开始', { exact: true }).waitFor()
    const overflow = await horizontalOverflow(page)
    record(`empty ${viewport.width} state rendered`, true)
    record(
      `empty ${viewport.width} no horizontal page overflow`,
      !overflow.overflow,
      JSON.stringify(overflow),
    )
    await page.screenshot({
      path: path.join(outDir, `empty-${viewport.width}.png`),
      fullPage: true,
    })
    await context.close()
  }

  record(
    'no unexpected browser JS errors',
    consoleErrors.length === 0,
    JSON.stringify(consoleErrors),
  )
} finally {
  await browser.close()
  fs.writeFileSync(
    path.join(outDir, 'results.json'),
    JSON.stringify({ results, consoleErrors }, null, 2),
  )
}

if (results.some((result) => !result.pass)) process.exitCode = 1
