import { chmod } from 'node:fs/promises'
import { build } from 'esbuild'

const outfile = 'dist/cli.mjs'
await build({
  entryPoints: ['src/cli/index.ts'],
  outfile,
  platform: 'node',
  format: 'esm',
  target: 'node20',
  banner: { js: '#!/usr/bin/env node' },
  bundle: true,
  minify: false,
  sourcemap: false,
})
await chmod(outfile, 0o755)
