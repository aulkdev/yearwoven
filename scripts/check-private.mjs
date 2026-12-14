import { execFileSync } from 'node:child_process'
import { existsSync, lstatSync, readFileSync, readlinkSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

const email = /[\w.%+-]+@(?:[\w-]+\.)+[a-z]{2,}\b/gi
const patterns = [
  // A file URL or JSON whitespace escape can immediately precede a local root.
  /(?:(?<![\w./-])|(?<=\bfile:\/\/(?:localhost)?|\\[nrtf]))\/(?:home|Users)\/[^\s"'<>]+/g,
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
  const names = new Set()
  function scan(path, line, value) {
    for (const pattern of checks) {
      for (const [match] of value.matchAll(pattern)) {
        if (pattern === email && /@(?:users\.noreply\.github\.com|example\.com)$/i.test(match)) continue
        hits.push({ path, line, match })
      }
    }
  }
  for (const { path, text } of files) {
    // Line zero denotes the tracked name, shared by staged and working copies.
    if (!names.has(path)) scan(path, 0, path)
    names.add(path)
    text.split(/\r?\n/).forEach((value, index) => scan(path, index + 1, value))
  }
  return hits
}

function git(...args) {
  return execFileSync('git', args, { encoding: 'utf8', stdio: 'pipe', maxBuffer: 64 * 1024 * 1024 })
}

function checkPrivate() {
  const list = '.plans/forbidden.txt'
  const forbidden = existsSync(list)
    ? readFileSync(list, 'utf8').split(/\r?\n/).map(line => line.trim())
        .filter(line => line && !line.startsWith('#'))
    : []

  let count = 0
  for (const path of git('ls-files', '-z').split('\0').filter(Boolean)) {
    // An unstaged edit or deletion can hide even a committed leak.
    const indexed = git('show', ':' + path)
    const copies = [{ path, text: indexed }]
    const stat = lstatSync(path, { throwIfNoEntry: false })
    let current
    if (stat?.isSymbolicLink()) current = readlinkSync(path)
    else if (stat?.isFile()) current = readFileSync(path, 'utf8')
    if (current !== undefined && current !== indexed) copies.push({ path, text: current })
    const hits = findLeaks(copies, forbidden)
    const label = hits.some(hit => hit.line === 0) ? '[private file name]' : path
    for (const { line } of hits) {
      console.error(label + ':' + line + ': potential private data')
      count++
    }
  }
  console.log(count + (count === 1 ? ' leak' : ' leaks'))
  if (count) process.exitCode = 1
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    checkPrivate()
  } catch {
    // Git and filesystem errors can include the private path itself.
    console.error('Privacy check failed: unable to scan tracked files')
    process.exitCode = 1
  }
}
