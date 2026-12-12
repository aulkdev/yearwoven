import { defineConfig } from '@playwright/test'

// For read-only home directories, install with
// PLAYWRIGHT_BROWSERS_PATH=node_modules/.cache/ms-playwright pnpm exec playwright install chromium
import { existsSync } from 'node:fs'
const cache = 'node_modules/.cache/ms-playwright'
if (existsSync(cache)) process.env.PLAYWRIGHT_BROWSERS_PATH ??= cache

export default defineConfig({ testDir: './tests/e2e' })
