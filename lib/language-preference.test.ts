import assert from 'node:assert/strict'
import test from 'node:test'
import { LANGUAGE_DISMISSAL_KEY, rememberLanguageDismissal, shouldOfferChineseSite } from './language-preference.ts'

test('language suggestions tolerate restricted browser storage', (t) => {
  const old = Object.getOwnPropertyDescriptor(globalThis, 'window')
  t.after(() => {
    if (old) Object.defineProperty(globalThis, 'window', old)
    else Reflect.deleteProperty(globalThis, 'window')
  })
  let reads = 0
  const restricted = { get localStorage() { reads++; throw new DOMException('Blocked', 'SecurityError') } }
  Object.defineProperty(globalThis, 'window', { configurable: true, value: restricted })
  assert.equal(shouldOfferChineseSite('en-US'), false)
  assert.equal(reads, 0)
  assert.equal(shouldOfferChineseSite('zh-CN'), false)
  assert.doesNotThrow(rememberLanguageDismissal)
  assert.equal(reads, 2)
})

test('language suggestions honor a saved dismissal and handle write failures', (t) => {
  const old = Object.getOwnPropertyDescriptor(globalThis, 'window')
  t.after(() => {
    if (old) Object.defineProperty(globalThis, 'window', old)
    else Reflect.deleteProperty(globalThis, 'window')
  })
  const store = new Map<string, string>()
  const localStorage = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => { store.set(key, value) },
  }
  Object.defineProperty(globalThis, 'window', { configurable: true, value: { localStorage } })
  assert.equal(shouldOfferChineseSite('zh-Hans'), true)
  rememberLanguageDismissal()
  assert.equal(store.get(LANGUAGE_DISMISSAL_KEY), 'true')
  assert.equal(shouldOfferChineseSite('zh-Hans'), false)
  localStorage.setItem = () => { throw new DOMException('Full', 'QuotaExceededError') }
  assert.doesNotThrow(rememberLanguageDismissal)
})
