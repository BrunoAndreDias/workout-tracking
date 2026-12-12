import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { chromium } from 'playwright'
import { acceptEveryConfirm, FAKE_MIC_ARGS, fakeWhisper, loadApp, openFresh, openPage, openWorkoutTab, readStored } from '../../../../e2e/_driver.mjs'
import { setOnly } from '../../../../server/env.ts'

export function runEnv(processEnv) {
  const { APP_URL: url, RUN_DIR: runDir } = setOnly(processEnv)
  if (!url || !runDir) throw new Error('set APP_URL and RUN_DIR from launch.sh output')
  return { url, runDir }
}

export async function openApp({ feature, mobile = false, fresh = true, init, mic = false, expectErrors = [], url, runDir } = {}) {
  if (!url || !runDir) throw new Error('pass the url and runDir of runEnv(process.env), read once at the start of the scenario')
  if (!feature) throw new Error('pass the feature id, e.g. { feature: "workouts" }')
  const dir = `${runDir}/${feature}`
  mkdirSync(dir, { recursive: true })
  const log = (line) => {
    console.log(line)
    appendFileSync(`${dir}/steps.log`, line + '\n')
  }

  const browser = await chromium.launch(mic ? { args: FAKE_MIC_ARGS } : {})
  const { page, errors, expected, reportErrors } = await openPage(browser, { mobile, expectErrors, ...(mic ? { permissions: ['microphone'] } : {}), today: null })
  if (init) await page.addInitScript(...(Array.isArray(init) ? init : [init]))
  const whisper = mic ? await fakeWhisper(page.context()) : null
  const confirms = []
  acceptEveryConfirm(page, (message) => {
    confirms.push(message)
    log(`confirm: ${message} -> accepted`)
  })
  await (fresh ? openFresh : loadApp)(page, url + '#treino')
  log(`open ${url} (${mobile ? 'mobile 390' : 'desktop 1280'})`)

  const dialog = page.getByRole('dialog')
  const app = {
    page,
    dialog,
    confirms,
    errors,
    expected,
    log,
    say: (text) => whisper.say(text),
    region: (name) => page.getByRole('region', { name, exact: true }),
    async workoutTab(name) {
      await openWorkoutTab(page, name)
      log(`Treino → ${name}`)
    },
    check(ok, msg) {
      if (!ok) {
        log(`FAIL: ${msg}`)
        throw new Error('FAIL: ' + msg)
      }
      log(`ok: ${msg}`)
    },
    stored: () => readStored(page),
    async shot(name, fullPage = true) {
      const path = `${dir}/${name}.png`
      await page.screenshot({ path, fullPage })
      log(`screenshot ${path}`)
    },
    async aria(name, locator = page.locator('body')) {
      const path = `${dir}/${name}.aria.yml`
      writeFileSync(path, await locator.ariaSnapshot())
      log(`aria ${path}`)
    },
    async saveStored(name = 'storage') {
      const path = `${dir}/${name}.json`
      writeFileSync(path, JSON.stringify(await app.stored(), null, 2))
      log(`storage ${path}`)
    },
    async download(locator) {
      const [file] = await Promise.all([page.waitForEvent('download'), locator.click()])
      const filename = file.suggestedFilename()
      const path = `${dir}/${filename}`
      await file.saveAs(path)
      log(`download ${path}`)
      const text = readFileSync(path, 'utf8')
      const json = (() => {
        try {
          return JSON.parse(text)
        } catch {
          return null
        }
      })()
      return { filename, path, json }
    },
    async close() {
      try {
        reportErrors(app.check)
      } finally {
        await browser.close()
      }
    },
  }
  return app
}
