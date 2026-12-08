export const blockStorage = (page) =>
  page.addInitScript(() => Object.defineProperty(window, 'localStorage', { configurable: true, get: () => { throw new DOMException('The operation is insecure.', 'SecurityError') } }))

export const failReadAfterNextWrite = (page, key) =>
  page.evaluate((key) => {
    const { getItem, setItem } = Storage.prototype
    let armed = false
    Storage.prototype.setItem = function (k, v) {
      if (k === key) armed = true
      return setItem.call(this, k, v)
    }
    Storage.prototype.getItem = function (k) {
      if (!armed || k !== key) return getItem.call(this, k)
      Storage.prototype.getItem = getItem
      Storage.prototype.setItem = setItem
      throw new DOMException('The operation is insecure.', 'SecurityError')
    }
  }, key)

export const breakNextSend = (page) =>
  page.evaluate(() => {
    const { stringify } = JSON
    JSON.stringify = function (value, ...rest) {
      if (value === null || typeof value !== 'object' || !('baseRev' in value)) return stringify.call(this, value, ...rest)
      JSON.stringify = stringify
      throw new Error('e2e: a bug in the sync code')
    }
  })

export const SYNC_FAILED_ERROR = /e2e: a bug in the sync code/
