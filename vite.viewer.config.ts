import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'

export default defineConfig({
  root: 'src/viewer',
  plugins: [
    {
      name: 'font-licenses',
      transformIndexHtml: () => ['bricolage', 'geist'].map(font => ({
        tag: 'script',
        attrs: { type: 'text/plain', 'data-license': font },
        children: readFileSync(`src/viewer/fonts/${font}/OFL.txt`, 'utf8'),
      })),
    },
    viteSingleFile({ outputFileName: 'viewer.html' }),
  ],
  build: { outDir: '../../dist', emptyOutDir: false, modulePreload: false },
})
