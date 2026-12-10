const DIALOGS = new WeakMap()

export function watchDialogs(page) {
  const dialogs = { next: [], every: null, wrong: [] }
  DIALOGS.set(page, dialogs)
  page.on('dialog', (d) => void answerDialog(dialogs, d))
  return (check) => {
    check(dialogs.wrong.length === 0, 'every dialog was expected' + (dialogs.wrong.length ? ': ' + dialogs.wrong.join(' / ') : ''))
    check(dialogs.next.length === 0, 'every expected confirm appeared' + (dialogs.next.length ? ', missing: ' + dialogs.next.map((c) => JSON.stringify(c.text)).join(' / ') : ''))
  }
}

function answerDialog(dialogs, d) {
  const message = d.message()
  const expected = dialogs.next.shift()
  if (expected) {
    const ok = typeof expected.text === 'string' ? message === expected.text : expected.text.test(message)
    if (ok) console.log('ok: confirm', JSON.stringify(message))
    else wrongDialog(dialogs, `expected ${JSON.stringify(expected.text)}, got ${JSON.stringify(message)}`)
    return expected.accept ? d.accept() : d.dismiss()
  }
  if (dialogs.every) {
    dialogs.every(message)
    return d.accept()
  }
  wrongDialog(dialogs, `unexpected ${d.type()} ${JSON.stringify(message)}: call confirmNext(page, message, { accept }) from e2e/_driver.mjs just before the click that asks it`)
  return d.dismiss()
}

function wrongDialog(dialogs, text) {
  console.error('FAIL (reported at noErrors): dialog', text)
  dialogs.wrong.push(text)
}

function dialogsOf(page) {
  const dialogs = DIALOGS.get(page)
  if (!dialogs) throw new Error('open the page with openPage before expecting a confirm on it')
  return dialogs
}

export function confirmNext(page, text, { accept }) {
  dialogsOf(page).next.push({ text, accept })
}

export function acceptEveryConfirm(page, onConfirm) {
  dialogsOf(page).every = onConfirm
}
