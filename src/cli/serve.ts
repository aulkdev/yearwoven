import { buildDefaults } from './args.js'
import { displayError } from './paths.js'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { createReadStream } from 'node:fs'
import { realpath, stat } from 'node:fs/promises'
import { createServer, type ServerResponse } from 'node:http'
import { BlockList, isIP } from 'node:net'
import { extname, isAbsolute, join, relative, sep } from 'node:path'
import { pipeline } from 'node:stream/promises'

const types: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.png': 'image/png', '.json': 'application/json',
  '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.woff2': 'font/woff2',
}
const headers = {
  'Content-Security-Policy': "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; font-src data:; img-src data: blob:; connect-src 'none'",
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Cache-Control': 'no-store',
}

async function sendFile(root: string, url: string, head: boolean, res: ServerResponse) {
  const missing = () => res.writeHead(404, headers).end()
  try {
    // Check decoded segments before any URL or filesystem normalization.
    const path = decodeURIComponent(url.split('?')[0])
    if (!path.startsWith('/') || path.startsWith('//') || /[\\:\0]/.test(path) || path.split('/').some(part => part.startsWith('.')))
      return missing()
    const file = await realpath(join(root, path === '/' ? 'index.html' : path.slice(1)))
    const local = relative(root, file)
    if (isAbsolute(local) || local.split(sep).some(part => part.startsWith('.'))) return missing()
    const info = await stat(file)
    if (!info.isFile()) return missing()
    res.writeHead(200, {
      ...headers, 'Content-Type': types[extname(file).toLowerCase()] ?? 'application/octet-stream',
      'Content-Length': info.size,
    })
    if (head) res.end()
    else await pipeline(createReadStream(file), res)
  } catch (error) {
    // Invalid URLs and inaccessible files are indistinguishable to clients.
    if (!res.headersSent) missing()
    else res.destroy()
    if (process.env.YEARWOVEN_DEBUG === '1') console.error(displayError(error))
  }
}

export async function serve(out: string, host = buildDefaults.host, port = buildDefaults.port) {
  const root = await realpath(out)
  const server = createServer((req, res) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405, { ...headers, Allow: 'GET, HEAD' }).end()
      return
    }
    void sendFile(root, req.url ?? '', req.method === 'HEAD', res)
  })
  for (let candidate = port; ; candidate++) {
    try {
      server.listen(candidate, host)
      await once(server, 'listening')
      break
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EADDRINUSE' || candidate >= Math.min(port + 20, 65535))
        throw error
    }
  }
  const address = server.address()
  if (!address || typeof address === 'string') throw new Error('Expected a TCP listener')
  return { server, port: address.port, address: address.address }
}

function openBrowser(url: string) {
  const warn = () => console.error('Could not open a browser. Open the URL above manually.')
  try {
    const child = process.platform === 'win32'
      ? spawn('cmd.exe', ['/c', 'start', '', url], { stdio: 'ignore' })
      : spawn(process.platform === 'darwin' ? 'open' : 'xdg-open', [url], { stdio: 'ignore' })
    child.once('error', warn)
    child.once('exit', code => { if (code !== 0) warn() })
    child.unref()
  } catch {
    warn()
  }
}

// BlockList also matches IPv4-mapped IPv6 addresses against IPv4 subnets.
const loopbackAddresses = new BlockList()
loopbackAddresses.addSubnet('127.0.0.0', 8)
loopbackAddresses.addAddress('::1', 'ipv6')

export function isLoopback(host: string) {
  const family = isIP(host)
  return host === 'localhost' || (family !== 0 && loopbackAddresses.check(host, family === 6 ? 'ipv6' : 'ipv4'))
}

export async function openStory(out: string, host = buildDefaults.host, requested = buildDefaults.port) {
  const { server, port, address } = await serve(out, host, requested)
  process.once('SIGINT', () => {
    server.close()
    server.closeAllConnections()
  })
  const loopback = isLoopback(address)
  const wildcard = address === '0.0.0.0' || address === '::'
  const name = wildcard ? 'localhost' : address.includes(':') ? `[${address}]` : address
  const url = `http://${name}:${port}`
  console.log(url)
  console.error(`Viewer running (PID ${process.pid}). Stop it with: kill ${process.pid}`)
  if (!loopback) console.error('The folder is reachable on your network.')
  if (wildcard || loopback) openBrowser(url)
}
