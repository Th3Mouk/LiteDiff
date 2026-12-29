/** `npm run screenshots`: every picture of the README, again. Set CHROME to the path of a Chromium when none is found. */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'
import { pages, fingerprint } from './pages.js'

const assets = fileURLToPath(new URL('../assets/', import.meta.url))
const font = readFileSync(new URL('../node_modules/@fontsource-variable/jetbrains-mono/files/jetbrains-mono-latin-wght-normal.woff2', import.meta.url)).toString('base64')
mkdirSync(assets, { recursive: true })
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: 'chrome' })
const made = {}
for (const { file, selector, html, scale = 2 } of pages) {
  const tab = await browser.newPage({ viewport: { width: 1300, height: 900 }, deviceScaleFactor: scale })
  await tab.setContent(html.replace('url(FONT)', `url(data:font/woff2;base64,${font})`))
  await tab.evaluate(() => document.fonts.ready)
  await tab.locator(selector).screenshot({ path: assets + file })
  await tab.close()
  made[file] = fingerprint(html)
}
await browser.close()
writeFileSync(`${assets}made-from.json`, JSON.stringify(made, null, 2) + '\n')
console.log(`${pages.length} pictures written`)
