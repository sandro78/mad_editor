import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { chromium } from 'playwright'

const browser = await chromium.launch({ headless: true })
try {
  const page = await browser.newPage({ viewport: { width: 1000, height: 800 } })
  await page.setContent('<div id="container"><iframe id="editor"></iframe></div><div id="menu" style="position:fixed;z-index:1;left:100px;top:100px;width:200px;height:200px;background:red"></div>')
  await page.evaluate(() => {
    const frame = document.querySelector('#editor')
    frame.style.cssText = 'position:fixed;left:0;top:0;width:800px;height:700px;border:0'
    const doc = frame.contentDocument
    doc.body.innerHTML = '<table class="wysiwyg-macro" data-macro-name="mad-editor" data-macro-parameters="source=json:&quot;graph TD; A--&gt;B&quot;"><tbody><tr><td>macro</td></tr></tbody></table>'
    const table = doc.querySelector('table')
    window.testOffset = 50
    table.getBoundingClientRect = () => ({ top: window.testOffset, bottom: window.testOffset + 600, left: 50, right: 750, width: 700, height: 600 })
    window.AJS = { contextPath: () => '', toInit: (callback) => callback(), Rte: { getEditor: () => ({ getDoc: () => doc, getContentAreaContainer: () => document.querySelector('#container') }) } }
    window.tinymce = { confluence: { macrobrowser: {} } }
  })
  const source = await readFile('confluence-plugin/src/main/resources/static/editor-preview-host.js', 'utf8')
  await page.addScriptTag({ content: source })
  await page.waitForFunction(() => document.querySelectorAll('iframe').length === 2)
  const preview = page.locator('iframe[title="Edit Mad Editor diagram"]')
  await assert.doesNotReject(() => preview.evaluate((element) => {
    if (element.style.height !== '600px' || element.style.width !== '700px') throw new Error('Unexpected full preview size')
  }))
  assert.equal(await page.evaluate(() => document.elementFromPoint(150, 150)?.id), 'menu')
  await page.evaluate(() => { window.testOffset = -200; window.dispatchEvent(new Event('scroll')) })
  await page.waitForFunction(() => document.querySelector('iframe[title="Edit Mad Editor diagram"]').style.top === '-200px')
  assert.deepEqual(await preview.evaluate((element) => [element.style.height, element.style.width, element.style.clipPath]), ['600px', '700px', 'inset(200px 0px 0px)'])
  console.log('Editor preview keeps its size while scrolling and stays below the menu.')
} finally {
  await browser.close()
}
