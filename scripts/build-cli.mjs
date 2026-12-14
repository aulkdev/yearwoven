import { chmod, writeFile } from 'node:fs/promises'
import { build } from 'esbuild'
import { notices } from './notices.mjs'

const outfile = 'dist/cli.mjs'
const result = await build({
  entryPoints: ['src/cli/index.ts'],
  outfile,
  platform: 'node',
  format: 'esm',
  target: 'node20',
  legalComments: 'inline',
  bundle: true,
  minify: false,
  sourcemap: false,
  metafile: true,
  write: false,
})
const notice = notices(Object.keys(result.metafile.inputs))
await writeFile(outfile, '#!/usr/bin/env node\n' + (notice && '/*!\n' + notice + '*/\n') + result.outputFiles[0].text)
await chmod(outfile, 0o755)
