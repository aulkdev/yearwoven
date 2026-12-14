import { mkdir, open } from 'node:fs/promises'
import { homedir, userInfo } from 'node:os'
import { dirname, join } from 'node:path'
import type { Stats } from '../core/types.js'
import { buildDigest, type Digest } from '../core/digest.js'
import { claudeCodeCwds, claudeCodeEvents, type SourceOpts } from '../core/sources/claude-code.js'
import { codexCwds, codexEvents } from '../core/sources/codex.js'
import { git, gitEvents, resolveProjectRoots } from '../core/sources/git.js'
import type { Args } from './args.js'
import { displayPath, outputDir } from './paths.js'

export async function discoverRoots(year: number, labels = new Map<string, string>(),
  claudeDir = join(homedir(), '.claude'), codexDir = join(homedir(), '.codex')) {
  return resolveProjectRoots([...await claudeCodeCwds(claudeDir), ...await codexCwds(codexDir, year)], labels, true)
}

export async function identities(gitDirs: Iterable<string> = []) {
  const redact = [userInfo().username]
  async function read(args: string[]) {
    for (const key of ['user.name', 'user.email']) {
      try {
        const stdout = await git([...args, '--get-all', key])
        redact.push(...stdout.trim().split(/\r?\n/))
      } catch (error) {
        // Only a silent exit 1 means unset. Never forward Git diagnostics or partial identities.
        if (error instanceof Error && 'code' in error && error.code === 1 &&
          'stdout' in error && error.stdout === '' && 'stderr' in error && error.stderr === '') continue
        throw new Error('Could not read Git identities for redaction')
      }
    }
  }
  await read(['config'])
  for (const repo of gitDirs) {
    const config = ['--git-dir', repo, 'config']
    // Effective config includes conditional and worktree identities, but can
    // silently fall back to global values if the repository disappeared.
    await read(config)
    await read([...config, '--local'])
  }
  return [...new Set(redact)]
}

export async function saveDigest(file: Digest, out?: string) {
  const path = out ?? join(outputDir(file.year), 'digest.json')
  await mkdir(dirname(path), { recursive: true, mode: 0o700 })
  const json = JSON.stringify(file) + '\n'
  const handle = await open(path, 'w', 0o600)
  try {
    await handle.chmod(0o600)
    await handle.writeFile(json)
  } finally {
    await handle.close()
  }
  console.error(`${displayPath(path)} (${Buffer.byteLength(json)} bytes, ${file.samples.length} samples)`)
  console.error('Review this file before giving it to an AI — it contains short excerpts of your prompts.')
}

export async function digest({ year, out, noGit, claudeDir = join(homedir(), '.claude'),
  codexDir = join(homedir(), '.codex') }: Extract<Args, { command: 'digest' }>) {
  const labels = new Map<string, string>()
  const roots = noGit ? undefined : await discoverRoots(year, labels, claudeDir, codexDir)
  let warnings = 0
  const coverage: Stats['coverage'] = {}
  const opts = (source: keyof typeof coverage): SourceOpts => ({
    year, labels, includeText: true, onWarn: () => warnings++, onCoverage: range => { coverage[source] = range },
  })
  async function* events() {
    yield* claudeCodeEvents(claudeDir, opts('claude-code'))
    yield* codexEvents(codexDir, opts('codex'))
    if (roots) yield* gitEvents(roots, [], { year, labels, onWarn: () => warnings++ })
  }
  const file = await buildDigest(events(), year, { year, coverage, redact: await identities(roots?.gitDirs) })
  if (warnings) console.error('Source warnings: ' + warnings)
  await saveDigest(file, out)
}
