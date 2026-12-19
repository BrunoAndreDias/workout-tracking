const NUMBER_FIELD = 'input[inputmode=numeric]:enabled:read-write, input[inputmode=decimal]:enabled:read-write'

let patched = false

export function typeNumbersKeyByKey(page) {
  if (patched) return
  patched = true
  const locator = Object.getPrototypeOf(page.locator('body'))
  const fill = locator.fill
  locator.fill = async function (value, options) {
    const timeout = options?.timeout
    const isNumberField = value !== '' && (await this.evaluate((el, selector) => el.matches(selector), NUMBER_FIELD, { timeout }))
    if (!isNumberField) return fill.call(this, value, options)
    await this.selectText({ force: options?.force, timeout })
    await this.pressSequentially(value, { timeout })
  }
}
