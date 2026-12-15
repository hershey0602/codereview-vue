// One-off real-browser verification of the three AI features.
// Uses cached playwright-core + installed Chrome. No key in this file.
import { chromium } from 'file:///C:/Users/26331/AppData/Local/npm-cache/_npx/e058441c325e062a/node_modules/playwright-core/index.mjs'
import { mkdirSync, writeFileSync } from 'node:fs'

const OUT = 'handoff/D/evidence/local-ai-connection'
mkdirSync(OUT, { recursive: true })
const results = []
const log = (name, pass, detail) => {
  results.push({ name, pass, detail })
  console.log(`${pass ? 'PASS' : 'FAIL'} ${name} :: ${detail}`)
}

const browser = await chromium.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
})
const context = await browser.newContext({
  viewport: { width: 1280, height: 900 },
})
const page = await context.newPage()
const pageErrors = []
const failedRequests = []
const chatBodies = []
page.on('pageerror', (e) => pageErrors.push(String(e)))
page.on('console', (m) => {
  if (m.type() === 'error') {
    // favicon.ico 404 is a harmless browser default request (index.html has no icon).
    if (
      /favicon\.ico/.test(m.text()) ||
      /Failed to load resource.*404/.test(m.text())
    )
      return
    pageErrors.push('console: ' + m.text())
  }
})
page.on('response', (r) => {
  if (r.status() >= 400 && !/favicon\.ico/.test(r.url()))
    failedRequests.push(`${r.status()} ${r.url()}`)
})
page.on('request', (r) => {
  if (/api\/ai\/chat/.test(r.url()) && r.method() === 'POST' && r.postData())
    chatBodies.push(r.postData())
})

try {
  await page.goto('http://127.0.0.1:5173/#/', { waitUntil: 'networkidle' })
  await page.waitForTimeout(600)

  // Discover the initialized database and a question id.
  const dbInfo = await page.evaluate(() => {
    const keys = Object.keys(localStorage)
    const dbKey = keys.find((k) => k.includes('codereview.db'))
    if (!dbKey) return { keys, dbKey: null }
    const db = JSON.parse(localStorage.getItem(dbKey))
    return {
      keys,
      dbKey,
      schemaVersion: db.schemaVersion,
      questions: (db.questions || []).map((q) => ({
        id: q.id,
        title: q.title,
      })),
      tags: (db.tags || []).map((t) => ({ id: t.id, name: t.name })),
      chapters: (db.chapters || []).map((c) => ({ id: c.id, name: c.name })),
    }
  })
  console.log('DB INFO:', JSON.stringify(dbInfo).slice(0, 800))
  writeFileSync(`${OUT}/db-info.json`, JSON.stringify(dbInfo, null, 2))
  log(
    'app boots with initialized db',
    !!dbInfo.dbKey,
    `dbKey=${dbInfo.dbKey} questions=${dbInfo.questions?.length} tags=${dbInfo.tags?.length}`,
  )

  // Ensure at least one question exists by creating one through the UI.
  let qid = dbInfo.questions[0]?.id
  if (!qid) {
    await page.goto('http://127.0.0.1:5173/#/notebook/new', {
      waitUntil: 'networkidle',
    })
    await page.waitForTimeout(400)
    await page.locator('#notebook-title').fill('二分查找第一次出现的位置')
    const chapterSel = page.locator('#notebook-chapter')
    const opts = await chapterSel
      .locator('option')
      .evaluateAll((els) => els.map((e) => e.value).filter(Boolean))
    if (opts.length) await chapterSel.selectOption(opts[0])
    const desc = page.locator('#notebook-description')
    if (await desc.count())
      await desc.fill(
        '给定升序数组与目标值，返回目标第一次出现的下标，不存在返回 -1。',
      )
    await page.getByRole('button', { name: '保存错题' }).click()
    await page.waitForTimeout(700)
    const db2 = await page.evaluate(() => {
      const db = JSON.parse(localStorage.getItem('codereview.db.v4'))
      return (db.questions || []).map((q) => ({ id: q.id, title: q.title }))
    })
    qid = db2[0]?.id
    log(
      'create a question via UI',
      !!qid,
      `created=${JSON.stringify(db2).slice(0, 150)}`,
    )
  }

  // ---------- Feature 1: question detail AI assistant ----------
  if (qid)
    if (qid) {
      await page.goto(`http://127.0.0.1:5173/#/notebook/${qid}`, {
        waitUntil: 'networkidle',
      })
      await page.waitForTimeout(500)
      const fab = page.locator('button[aria-label="AI 助手"]').first()
      const fabVisible = await fab.isVisible().catch(() => false)
      log('detail: AI button visible', fabVisible, `question=${qid}`)
      if (fabVisible) {
        await fab.click()
        await page.waitForTimeout(400)
        const panelTitle = await page
          .getByText('与这道题聊一聊')
          .isVisible()
          .catch(() => false)
        log('detail: chat panel opens', panelTitle, 'panel visible')
        const box = page.getByPlaceholder('描述你的疑惑…')
        await box.fill('请给出这道题的关键思路和边界情况，简明回答。')
        // consent checkbox must be ticked to send (canSend depends on it)
        const consent = page.locator(
          'label:has-text("允许发送题干") input[type=checkbox]',
        )
        if ((await consent.count()) && !(await consent.isChecked()))
          await consent.check()
        await page.getByRole('button', { name: '向 AI 提问' }).click()
        await page
          .waitForFunction(
            () =>
              document.querySelectorAll('.ai-panel article.assistant').length >
              0,
            null,
            { timeout: 60000 },
          )
          .catch(() => {})
        const answer = await page
          .locator('.ai-panel article.assistant p')
          .first()
          .textContent()
          .catch(() => '')
        log(
          'detail: real AI answer shown',
          (answer || '').length > 20,
          `answerChars=${(answer || '').length} head=${(answer || '').slice(0, 60)}`,
        )
        const lastBody = chatBodies[chatBodies.length - 1] || ''
        let ctxHasCode = false
        try {
          const payload = JSON.parse(lastBody)
          ctxHasCode =
            payload.questionContext &&
            Object.prototype.hasOwnProperty.call(
              payload.questionContext,
              'code',
            )
        } catch {}
        log(
          'detail: no user code sent when not consented',
          !ctxHasCode,
          `chatRequests=${chatBodies.length} questionContextHasCode=${ctxHasCode}`,
        )
        await page.screenshot({
          path: `${OUT}/detail-ai-answer.png`,
          fullPage: true,
        })
      }
    }

  // ---------- Feature 2: review page AI assistant ----------
  // Enter single-question review directly so a current question exists.
  await page.goto(
    `http://127.0.0.1:5173/#/review?mode=single&questionId=${qid}`,
    { waitUntil: 'networkidle' },
  )
  await page.waitForTimeout(700)
  const reviewFab = page.locator('button[aria-label="AI 助手"]').first()
  const reviewFabVisible = await reviewFab.isVisible().catch(() => false)
  log(
    'review: AI button visible',
    reviewFabVisible,
    `visible=${reviewFabVisible}`,
  )
  if (reviewFabVisible) {
    await reviewFab.click()
    await page.waitForTimeout(400)
    const box = page.getByPlaceholder('描述你的疑惑…')
    if (await box.count()) {
      await box.fill('复习时这道题容易错在哪里？给一句提示。')
      const consent = page.locator(
        'label:has-text("允许发送题干") input[type=checkbox]',
      )
      if ((await consent.count()) && !(await consent.isChecked()))
        await consent.check()
      const dlg = page.getByRole('dialog', { name: '与这道题聊一聊' })
      await dlg.getByRole('button', { name: '向 AI 提问' }).click()
      await page
        .waitForFunction(
          () =>
            document.querySelectorAll('.ai-panel article.assistant').length > 0,
          null,
          { timeout: 60000 },
        )
        .catch(() => {})
      const answer = await page
        .locator('.ai-panel article.assistant p')
        .first()
        .textContent()
        .catch(() => '')
      log(
        'review: real AI answer shown',
        (answer || '').length > 10,
        `answerChars=${(answer || '').length} head=${(answer || '').slice(0, 60)}`,
      )
      await page.screenshot({
        path: `${OUT}/review-ai-answer.png`,
        fullPage: true,
      })
    } else {
      log('review: real AI answer shown', false, 'composer not found')
    }
  }

  // ---------- Feature 3: practice AI generate ----------
  await page.goto('http://127.0.0.1:5173/#/practice', {
    waitUntil: 'networkidle',
  })
  await page.waitForTimeout(500)
  const aiTab = page.getByRole('button', { name: 'AI出题' })
  const aiTabCount = await aiTab.count()
  log('practice: AI出题 tab present', aiTabCount > 0, `count=${aiTabCount}`)
  if (aiTabCount) {
    await aiTab.first().click()
    await page.waitForTimeout(400)
    const tagCheckboxes = page.locator('fieldset input[type=checkbox]')
    const tagCount = await tagCheckboxes.count()
    log('practice: tag choices available', tagCount > 0, `tags=${tagCount}`)
    if (tagCount) {
      await tagCheckboxes.first().check()
      await page.getByRole('button', { name: '生成编程题' }).click()
      await page.waitForTimeout(300)
      const confirmBtn = page.getByRole('button', { name: '确认生成' })
      if (await confirmBtn.count()) {
        await confirmBtn.click()
        await page
          .waitForFunction(
            () =>
              (document.body.innerText.match(/AI 生成|AI生成|已生成/) || [])
                .length > 0 ||
              document.querySelectorAll('.exercise-card').length > 0,
            null,
            { timeout: 60000 },
          )
          .catch(() => {})
        await page.waitForTimeout(500)
        const body = await page.locator('body').innerText()
        const generated = /AI 生成|AI生成|生成练习|sourceType/.test(body)
        log(
          'practice: AI exercises generated',
          generated,
          `bodyHasGenerated=${generated}`,
        )
        // Open the generated question and complete a self-rating submission.
        const startBtn2 = page.getByRole('button', { name: '开始训练' }).first()
        if (await startBtn2.count()) {
          await startBtn2.click()
          await page.waitForTimeout(400)
          const codeArea = page.locator('textarea[aria-label="训练代码"]')
          if (await codeArea.count()) {
            await codeArea.fill(
              'function first(nums, t){ let l=0,r=nums.length-1,a=-1; while(l<=r){const m=(l+r)>>1; if(nums[m]>=t){a=m;r=m-1}else l=m+1} return a }',
            )
            const reveal = page.getByRole('button', { name: '查看参考实现' })
            if (await reveal.count()) await reveal.click()
            await page.waitForTimeout(300)
            const understood = page.getByRole('button', {
              name: '理解',
              exact: true,
            })
            if (await understood.count()) await understood.click()
            const submitBtn = page.getByRole('button', { name: '提交状态' })
            if (await submitBtn.count()) {
              await submitBtn.click()
              await page.waitForTimeout(700)
              const after = await page.locator('body').innerText()
              const submitted =
                /训练状态已保存|代码已保存|已记录|已提交|提交成功/.test(after)
              log(
                'practice: self-rating submitted for AI exercise',
                submitted,
                `submitted=${submitted}`,
              )
            } else {
              log(
                'practice: self-rating submitted for AI exercise',
                false,
                'submit button not found',
              )
            }
          } else {
            log(
              'practice: self-rating submitted for AI exercise',
              false,
              'code editor not found',
            )
          }
        } else {
          log(
            'practice: self-rating submitted for AI exercise',
            false,
            '开始训练 button not found',
          )
        }
      } else {
        log(
          'practice: AI exercises generated',
          false,
          'confirm button not found',
        )
      }
      await page.screenshot({
        path: `${OUT}/practice-ai-generate.png`,
        fullPage: true,
      })
    }
  }

  // ---------- Negative: backend unavailable -> clear error prompt ----------
  const dbRaw = await page.evaluate(() =>
    localStorage.getItem('codereview.db.v4'),
  )
  const badCtx = await browser.newContext({
    viewport: { width: 1280, height: 900 },
  })
  await badCtx.addInitScript((raw) => {
    if (raw) localStorage.setItem('codereview.db.v4', raw)
  }, dbRaw)
  const bad = await badCtx.newPage()
  await bad.route('**/api/ai/**', (route) => route.abort('connectionfailed'))
  await bad.goto(`http://127.0.0.1:5173/#/notebook/${qid}`, {
    waitUntil: 'networkidle',
  })
  await bad.waitForTimeout(400)
  const badFab = bad.locator('button[aria-label="AI 助手"]').first()
  if (await badFab.count()) {
    await badFab.click()
    await bad.waitForTimeout(500)
    const dlg2 = bad.getByRole('dialog', { name: '与这道题聊一聊' })
    const notConnected = await dlg2
      .getByText('AI服务尚未连接')
      .count()
      .catch(() => 0)
    const sendBtn = dlg2.getByRole('button', { name: '向 AI 提问' })
    const sendDisabled = await sendBtn.isDisabled().catch(() => null)
    log(
      'backend down: clear error prompt shown',
      notConnected > 0 && sendDisabled === true,
      `notConnected=${notConnected} sendDisabled=${sendDisabled}`,
    )
    await bad.screenshot({
      path: `${OUT}/backend-unavailable.png`,
      fullPage: true,
    })
  } else {
    log('backend down: clear error prompt shown', false, 'AI button not found')
  }
  await badCtx.close()

  log(
    'no page/console errors (favicon ignored)',
    pageErrors.length === 0 && failedRequests.length === 0,
    pageErrors.concat(failedRequests).slice(0, 5).join(' | ') || 'none',
  )
} catch (e) {
  log('SCRIPT ERROR', false, String(e && e.stack ? e.stack : e))
} finally {
  writeFileSync(
    `${OUT}/results.json`,
    JSON.stringify(
      {
        timestamp: new Date().toISOString(),
        results,
        pageErrors,
        failedRequests,
        model: 'deepseek-chat',
        baseUrl: 'https://api.deepseek.com/v1',
      },
      null,
      2,
    ),
  )
  const pass = results.filter((r) => r.pass).length
  console.log(`\nSUMMARY ${pass}/${results.length}`)
  await browser.close()
}
