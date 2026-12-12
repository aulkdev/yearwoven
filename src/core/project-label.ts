import { resolve, win32 } from 'node:path'

export function projectLabel(cwd: string, home: string, seen: Map<string, string>): string {
  const path = resolve(cwd)
  const known = seen.get(path)
  if (known) return known

  const base = path === resolve(home) ? 'home' : win32.basename(path) || 'root'
  const used = new Set(seen.values())
  let label = base
  for (let i = 2; used.has(label); i++) label = base + '·' + i
  seen.set(path, label)
  return label
}
