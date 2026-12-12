import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'

export default defineConfig({
  root: 'src/site',
  base: './',
  build: { outDir: '../../dist-site', emptyOutDir: true, modulePreload: false },
  worker: { format: 'es' },
  plugins: [{
    name: 'yearwoven-viewer',
    transformIndexHtml(html) {
      const viewer = readFileSync('src/viewer/index.html', 'utf8')
      const shell = viewer.match(/<main hidden>[\s\S]*?<\/main>/)?.[0]
      if (!shell) throw new Error('Missing viewer markup')
      const notices = readFileSync('THIRD_PARTY_NOTICES.md', 'utf8')
      return html.replace('<!-- viewer -->', () => shell)
        .replace('</body>', () => '<script type="text/plain" data-license="third-party">' + notices + '</script></body>')
    },
    generateBundle() {
      for (const font of ['bricolage', 'geist']) this.emitFile({
        type: 'asset', fileName: 'assets/' + font + '-OFL.txt',
        source: readFileSync('src/viewer/fonts/' + font + '/OFL.txt'),
      })
    },
  }],
})
