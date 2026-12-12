import { execFileSync } from 'node:child_process'
import { existsSync, lstatSync, readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

const email = /[\w.%+-]+@(?:[\w-]+\.)+[a-z]{2,}\b/gi
const patterns = [
  /\/(?:home|Users)\/[^\s"'<>]+/g,
  /[a-z]:[\\/]Users[\\/][^\s"'<>]+/gi,
  email,
  /\bsk-ant-[\w-]+…?/g,
]

/**
 * @param {{path: string, text: string}[]} files
 * @param {string[]} forbidden
 * @returns {{path: string, line: number, match: string}[]}
 */
export function findLeaks(files, forbidden) {
  const literals = forbidden.filter(Boolean).map(value =>
    new RegExp(value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'),
  )
  const checks = [...patterns, ...literals]
  const hits = []
  for (const { path, text } of files) {
    for (const [index, line] of text.split(/\r?\n/).entries()) {
      for (const pattern of checks) {
        for (const [match] of line.matchAll(pattern)) {
          if (pattern === email && /@(?:users\.noreply\.github\.com|example\.com)$/i.test(match)) continue
          hits.push({ path, line: index + 1, match })
        }
      }
    }
  }
  return hits
}

function git(...args) {
  return execFileSync('git', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
}

function checkPrivate() {
  const list = '.plans/forbidden.txt'
  const forbidden = existsSync(list)
    ? readFileSync(list, 'utf8').split(/\r?\n/).map(line => line.trim())
        .filter(line => line && !line.startsWith('#'))
    : []

  const staged = new Set(git('diff', '--cached', '--name-only', '-z').split('\0'))
  let count = 0
  for (const path of git('ls-files', '-z').split('\0').filter(Boolean)) {
    const current = lstatSync(path, { throwIfNoEntry: false })?.isFile()
      ? readFileSync(path, 'utf8') : undefined
    // A later edit can hide a leak that is still in the index.
    const indexed = staged.has(path) ? git('show', ':' + path) : undefined
    for (const text of new Set([current, indexed])) {
      if (text === undefined) continue
      for (const { line } of findLeaks([{ path, text }], forbidden)) {
        console.error(path + ':' + line + ': potential private data')
        count++
      }
    }
  }
  console.log(count + (count === 1 ? ' leak' : ' leaks'))
  if (count) process.exitCode = 1
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  checkPrivate()
}
