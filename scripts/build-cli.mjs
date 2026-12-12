import { chmod, readFile } from 'node:fs/promises'
import { build } from 'esbuild'

const outfile = 'dist/cli.mjs'
await build({
  entryPoints: ['src/cli/index.ts'],
  outfile,
  platform: 'node',
  format: 'esm',
  target: 'node20',
  legalComments: 'inline',
  banner: { js: '#!/usr/bin/env node\n/*!\n' + await readFile('THIRD_PARTY_NOTICES.md', 'utf8') + '*/' },
  bundle: true,
  minify: false,
  sourcemap: false,
})
await chmod(outfile, 0o755)
