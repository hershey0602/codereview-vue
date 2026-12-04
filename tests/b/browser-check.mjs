import assert from 'node:assert/strict'
import { writeFile, mkdir } from 'node:fs/promises'
import { createServer } from 'vite'
const { chromium } = await import(
  process.env.B_PLAYWRIGHT_ENTRY ||
    '../../../.toolchain/browser-qa/node_modules/playwright-core/index.mjs'
)

const browser = await chromium.launch({
  executablePath:
    process.env.B_BROWSER_PATH ||
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  headless: true,
})
const base = 'http://127.0.0.1:5176/'
const server = await createServer({
  server: { host: '127.0.0.1', port: 5176, strictPort: true },
})
await server.listen()
const evidence = {
  browser: `Microsoft Edge ${browser.version()}`,
  fixture: 'Production routes with the read-only G0 workspace',
  sizes: [],
  scenarios: [],
  errors: [],
}
const notebookHeading = (page) =>
  page.getByRole('heading', { name: '我的错题本' })
const newPageHeading = (page) => page.getByRole('heading', { name: '新建错题' })
async function noOverflow(page) {
  const sizes = await page.evaluate(() => ({
    viewport: document.documentElement.clientWidth,
    page: document.documentElement.scrollWidth,
  }))
  assert.equal(sizes.viewport, sizes.page)
}
const nameField = (page) => page.getByLabel('题目名称')
const description = (page) => page.getByLabel('题目描述')
try {
  for (const width of [375, 768, 1440]) {
    const context = await browser.newContext({
      viewport: { width, height: 960 },
      permissions: ['clipboard-read', 'clipboard-write'],
    })
    const page = await context.newPage()
    page.on('pageerror', (error) => evidence.errors.push(error.message))
    await page.goto(
      base +
        '#/notebook?chapterId=ch-search&tagIds=tag-binary,tag-stack&sort=review-asc',
      { waitUntil: 'networkidle' },
    )
    await notebookHeading(page).waitFor()
    await noOverflow(page)
    assert.equal(
      await page.locator('.tree').evaluate((tree) => tree.open),
      width > 870,
    )
    assert.equal(await page.locator('.question-row').count(), 2)
    await page.reload({ waitUntil: 'networkidle' })
    assert.equal(await page.locator('.question-row').count(), 2)
    await page.locator('.question-title').first().click()
    await page.getByRole('heading', { name: '题面', exact: true }).waitFor()
    await noOverflow(page)
    const review = await page
      .getByRole('link', { name: '开始复习', exact: true })
      .last()
      .getAttribute('href')
    const practice = await page
      .getByRole('link', { name: '强化训练', exact: true })
      .last()
      .getAttribute('href')
    assert.match(review, /mode=single&questionId=q-binary-01/)
    assert.match(
      practice,
      /mode=tag&tagId=tag-binary&sourceQuestionId=q-binary-01/,
    )
    if (width === 1440) {
      const expectedCode = await page
        .getByLabel('参考代码', { exact: true })
        .inputValue()
      await page.getByRole('button', { name: '复制参考代码' }).click()
      await page.getByRole('status').filter({ hasText: '代码已复制' }).waitFor()
      assert.equal(
        await page.evaluate(() => navigator.clipboard.readText()),
        expectedCode,
      )
      evidence.scenarios.push(
        'Read-only code comparison copied the original reference code',
      )
    }
    await page.getByRole('link', { name: '编辑', exact: true }).click()
    await page.getByRole('heading', { name: '编辑错题' }).waitFor()
    await noOverflow(page)
    assert.equal(
      await page.locator('#notebook-chapter').inputValue(),
      'ch-search',
    )
    assert.equal(await page.locator('#notebook-note').count(), 1)
    const code = page.locator('[data-field="referenceCode"] textarea')
    await code.fill('const value = '.padEnd(320, 'x'))
    const codeScroll = await code.evaluate((el) => ({
      scroll: el.scrollWidth,
      width: el.clientWidth,
    }))
    assert.ok(
      codeScroll.scroll > codeScroll.width,
      'long code scrolls inside editor',
    )
    await noOverflow(page)
    page.once('dialog', (dialog) => dialog.dismiss())
    await page.getByRole('button', { name: '取消', exact: true }).click()
    assert.equal(await code.inputValue(), 'const value = '.padEnd(320, 'x'))
    page.once('dialog', (dialog) => dialog.accept())
    await page.getByRole('button', { name: '取消', exact: true }).click()
    await page.getByRole('heading', { name: '题面', exact: true }).waitFor()
    await page.getByRole('link', { name: '返回错题本' }).click()
    await notebookHeading(page).waitFor()
    assert.match(page.url(), /chapterId=ch-search/)
    assert.match(page.url(), /sort=review-asc/)
    await page.getByRole('link', { name: '新建错题' }).click()
    await newPageHeading(page).waitFor()
    assert.equal(
      await page.locator('#notebook-chapter').inputValue(),
      'ch-search',
    )
    await page.getByRole('button', { name: '保存错题' }).click()
    await page.waitForFunction(
      () => document.activeElement.id === 'notebook-title',
    )
    await noOverflow(page)

    if (width === 1440) {
      const raw = '两数求和。\r\n【输入样例1】\r\n5 8\r\nSample Output 1\r\n13'
      await page.locator('#notebook-raw').evaluate((element, text) => {
        const data = new DataTransfer()
        data.setData('text/plain', text)
        element.dispatchEvent(
          new ClipboardEvent('paste', {
            clipboardData: data,
            bubbles: true,
            cancelable: true,
          }),
        )
      }, raw)
      await page.waitForFunction(
        () => document.querySelector('#notebook-sampleOutput').value === '13',
      )
      assert.equal(
        await page.locator('#notebook-sampleInput').inputValue(),
        '5 8',
      )
      await page.getByLabel('输入样例').fill('3 4')
      await page.getByRole('button', { name: '重新识别' }).click()
      await page.getByRole('button', { name: '保留手动内容' }).click()
      assert.equal(await page.getByLabel('输入样例').inputValue(), '3 4')
      await page.getByRole('button', { name: '重新识别' }).click()
      await page.getByRole('button', { name: '覆盖并应用' }).click()
      assert.equal(await page.getByLabel('输入样例').inputValue(), '5 8')
      assert.match(await page.locator('#notebook-raw').inputValue(), /5 8/)
      evidence.scenarios.push(
        'CRLF paste recognized, manual override canceled then confirmed, original statement remained',
      )

      await page.getByRole('button', { name: '新建章节' }).click()
      assert.equal(
        await page
          .getByRole('dialog', { name: '新建章节' })
          .getByLabel('所属课程')
          .inputValue(),
        'course-ds',
      )
      await page
        .getByRole('dialog', { name: '新建章节' })
        .getByRole('button', { name: '关闭' })
        .click()
      assert.equal(await description(page).inputValue(), '两数求和。')

      const file = page.locator('.image-capture input[type=file]')
      const png = await page.evaluate(() => {
        const canvas = document.createElement('canvas')
        canvas.width = 20
        canvas.height = 30
        const ctx = canvas.getContext('2d')
        ctx.fillStyle = '#6156d9'
        ctx.fillRect(0, 0, 20, 30)
        return canvas.toDataURL('image/png').split(',')[1]
      })
      const image = Buffer.from(png, 'base64')
      await file.setInputFiles([
        { name: 'one.png', mimeType: 'image/png', buffer: image },
        { name: 'two.png', mimeType: 'image/png', buffer: image },
      ])
      await page.getByText('展开查看完整拼接结果').waitFor()
      const sequence = page.locator('.image-order li')
      assert.equal(await sequence.count(), 2)
      await page.getByRole('button', { name: '上移第 2 张截图' }).click()
      await page.waitForFunction(
        () =>
          !document.querySelector('.image-capture input[type=file]').disabled,
      )
      await file.setInputFiles({
        name: 'broken.png',
        mimeType: 'image/png',
        buffer: Buffer.from('invalid'),
      })
      await page.waitForFunction(
        () =>
          !document.querySelector('.image-capture input[type=file]').disabled,
      )
      assert.equal(await sequence.count(), 2)
      await nameField(page).fill('本地验收截图题')
      await description(page).fill('')
      await page.getByRole('button', { name: '保存错题' }).click()
      await page
        .getByRole('alert')
        .filter({ hasText: '真实数据层尚未接入' })
        .waitFor()
      assert.equal(await nameField(page).inputValue(), '本地验收截图题')
      assert.equal(await sequence.count(), 2)
      assert.ok(page.url().includes('/notebook/new'))
      evidence.scenarios.push(
        'Real canvas composition, reorder, invalid image retained both prior images, image-only save passed B validation, G0 write rejection retained draft',
      )

      page.once('dialog', (dialog) => dialog.accept())
      await page.goto(base + '#/notebook/invalid-question')
      await page.getByRole('heading', { name: '题目不存在或已删除' }).waitFor()
      await page.getByRole('link', { name: '返回错题本' }).click()
      await notebookHeading(page).waitFor()
      await page.getByLabel('搜索', { exact: true }).fill('绝对没有匹配')
      await page.getByRole('heading', { name: '没有符合条件的错题' }).waitFor()
      await page.getByRole('button', { name: '清除筛选' }).first().click()
      await page.locator('.question-title').first().waitFor()
      evidence.scenarios.push(
        'Unknown question recovery, debounced search, clear filters',
      )
    }
    evidence.sizes.push({
      width,
      result: 'passed',
      checks: [
        'refreshed filter',
        'three routes fit viewport',
        'local code scroll',
        'review/practice hrefs',
        'dirty cancel',
        'retained filter',
        'form error focus',
      ],
    })
    await context.close()
  }
  assert.deepEqual(evidence.errors, [])
} finally {
  await mkdir('handoff/B/evidence', { recursive: true })
  await writeFile(
    'handoff/B/evidence/browser.json',
    JSON.stringify(evidence, null, 2) + '\n',
  )
  await browser.close()
  await server.close()
}
