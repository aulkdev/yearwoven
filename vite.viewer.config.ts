import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import { notices } from './scripts/notices.mjs'
import { viteSingleFile } from 'vite-plugin-singlefile'

export default defineConfig({
  root: 'src/viewer',
  plugins: [
    {
      name: 'font-licenses',
      transformIndexHtml: {
        order: 'post',
        handler: (_html, { bundle }) => {
          const modules = Object.values(bundle ?? {}).flatMap(chunk => chunk.type === 'chunk' ? chunk.moduleIds : [])
          return [
            ...['bricolage', 'geist'].map(font => ({
              tag: 'script',
              attrs: { type: 'text/plain', 'data-license': font },
              children: readFileSync(`src/viewer/fonts/${font}/OFL.txt`, 'utf8'),
            })),
            { tag: 'script', attrs: { type: 'text/plain', 'data-license': 'third-party' }, children: notices(modules, ['Fonts']) },
          ]
        },
      },
    },
    viteSingleFile({ outputFileName: 'viewer.html' }),
  ],
  build: { outDir: '../../dist', emptyOutDir: false, modulePreload: false },
})
