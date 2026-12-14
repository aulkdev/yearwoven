import { readFileSync } from 'node:fs'

// The npm package a bundled module path belongs to, or undefined for our own code.
export function packageOf(path) {
  const normal = path.replaceAll('\\', '/')
  const at = normal.lastIndexOf('node_modules/')
  if (at < 0) return undefined
  const [scope, name] = normal.slice(at + 'node_modules/'.length).split('/')
  return scope.startsWith('@') ? scope + '/' + name : scope
}

// The THIRD_PARTY_NOTICES.md sections for exactly what a bundle contains.
// A bundled package without a section fails the build.
export function notices(paths, extra = []) {
  const sections = new Map(readFileSync('THIRD_PARTY_NOTICES.md', 'utf8').split(/^## /m).slice(1)
    .map(section => [section.slice(0, section.indexOf('\n')).trim(), '## ' + section.trim()]))
  const packages = [...new Set(paths.map(packageOf).filter(Boolean))].sort()
  const missing = packages.filter(name => !sections.has(name))
  if (missing.length) throw new Error('THIRD_PARTY_NOTICES.md has no section for ' + missing.join(', '))
  const included = [...packages, ...extra]
  if (!included.length) return ''
  const text = '# Third-party notices\n\n' + included.map(name => sections.get(name)).join('\n\n') + '\n'
  if (text.includes('*/')) throw new Error('A notice contains */ and cannot go in a comment')
  return text
}
