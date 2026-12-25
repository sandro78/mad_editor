import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, join, normalize } from 'node:path'
import { chromium } from 'playwright'

const root = join(process.cwd(), 'confluence-plugin/src/main/resources/static')
const server = createServer(async (request, response) => {
  const name = decodeURIComponent(new URL(request.url, 'http://localhost').pathname).replace('/download/resources/ru.sandro.mad-editor-confluence/', '')
  if (name === '/') { response.writeHead(200, { 'content-type': 'text/html' }); response.end('<!doctype html><body></body>'); return }
  const path = normalize(join(root, name))
  if (!path.startsWith(root + '/')) { response.writeHead(403).end(); return }
  try {
    const data = await readFile(path)
    const type = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.svg': 'image/svg+xml' }[extname(path)] ?? 'application/octet-stream'
    response.writeHead(200, { 'content-type': type }).end(data)
  } catch { response.writeHead(404).end() }
})
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
const browser = await chromium.launch({ headless: true })
try {
  const page = await browser.newPage({ viewport: { width: 1000, height: 800 } })
  await page.goto(`http://127.0.0.1:${server.address().port}/`)
  await page.evaluate(() => {
    document.body.innerHTML = '<div id="scroll" style="height:700px;overflow:auto;position:relative"><div id="container" style="height:2200px"><iframe id="editor" style="width:800px;height:700px;border:0"></iframe></div></div>'
    const editorFrame = document.querySelector('#editor')
    const doc = editorFrame.contentDocument
    doc.body.innerHTML = '<table class="wysiwyg-macro" data-macro-name="mad-editor" data-macro-parameters="source=json:&quot;flowchart LR; A[First]--&gt;B[One]&quot;"><tbody><tr><td>first</td></tr></tbody></table><table class="wysiwyg-macro" data-macro-name="mad-editor" data-macro-parameters="source=json:&quot;flowchart LR; A[Second]--&gt;B[Two]&quot;"><tbody><tr><td>second</td></tr></tbody></table>'
    const tables = doc.querySelectorAll('table')
    window.testOffset = 0
    tables.forEach((table, index) => { table.getBoundingClientRect = () => ({ top: 30 + index * 900 - window.testOffset, bottom: 630 + index * 900 - window.testOffset, left: 20, right: 720, width: 700, height: 600 }) })
    window.AJS = { contextPath: () => '', toInit: (callback) => callback(), Rte: { getEditor: () => ({ getDoc: () => doc, getContentAreaContainer: () => document.querySelector('#container'), focus: () => {}, selection: { select: () => {} } }) } }
    window.tinymce = { confluence: { macrobrowser: { editMacro: (table) => { window.editedMacro = table.textContent } } } }
  })
  await page.addScriptTag({ content: await readFile(join(root, 'editor-preview-host.js'), 'utf8') })
  await page.waitForFunction(() => document.querySelectorAll('iframe[title="Edit Mad Editor diagram"]').length === 2)
  const previews = page.locator('iframe[title="Edit Mad Editor diagram"]')
  await assert.equal(await previews.nth(1).evaluate((frame) => frame.style.visibility), 'hidden')
  const second = page.frameLocator('iframe[title="Edit Mad Editor diagram"] >> nth=1')
  await second.locator('svg').waitFor({ state: 'attached', timeout: 30000 })
  await page.evaluate(() => { window.testOffset = 850; window.dispatchEvent(new Event('scroll')) })
  await page.waitForFunction(() => document.querySelectorAll('iframe[title="Edit Mad Editor diagram"]')[1].style.visibility === 'visible')
  await second.getByText('Second', { exact: true }).waitFor({ state: 'visible', timeout: 30000 })
  const box = await second.locator('.mad-editor-editor-placeholder__diagram').boundingBox()
  assert.ok(box.width > 50 && box.width < 700 && box.height > 20 && box.height < 600, `Bad diagram size: ${JSON.stringify(box)}`)
  const scroll = page.locator('#scroll')
  await previews.nth(1).hover()
  await page.mouse.wheel(0, 250)
  await page.waitForFunction(() => document.querySelector('#scroll').scrollTop > 0 || document.querySelector('#editor').contentDocument.scrollingElement.scrollTop > 0)
  const scrolled = await scroll.evaluate((element) => element.scrollTop + document.querySelector('#editor').contentDocument.scrollingElement.scrollTop)
  assert.ok(scrolled > 0)
  await second.getByRole('button', { name: 'Edit diagram' }).click()
  await page.waitForFunction(() => window.editedMacro === 'second')
  console.log('Off-screen diagram renders correctly and wheel scrolls the editor container.')
} finally {
  await browser.close()
  await new Promise((resolve) => server.close(resolve))
}
