import { expect, test } from 'vitest'
import { countPhrases } from '../../src/core/phrases.js'

test('counts whole phrases and aliases case insensitively', () => {
  expect(countPhrases('Thanks! thank you, ty. pls fix, please')).toEqual({ thanks: 3, please: 2 })
  expect(countPhrases('sorry wait perfect WTF LGTM again waiting perfectly')).toEqual({
    sorry: 1, wait: 1, perfect: 1, wtf: 1, lgtm: 1, again: 1,
  })
})

test('ignores fenced code', () => {
  expect(countPhrases('wait ```ts\nthanks\n``` please ```sorry```')).toEqual({ wait: 1, please: 1 })
})

test('ignores everything after an unclosed code fence', () => {
  expect(countPhrases('please fix\n```ts\nthanks\nwait again')).toEqual({ please: 1 })
})
