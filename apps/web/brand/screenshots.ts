import { mkdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { chromium, type Page } from '@playwright/test'

/** Takes the README pictures from the live demo: `pnpm --filter @adledger/web screenshots`. */
const SITE = process.env.BRAND_SITE_URL ?? 'https://adledger.andreus0212.workers.dev'
const folder = fileURLToPath(new URL('../../../docs/screenshots/', import.meta.url))

const DESKTOP = { width: 1600, height: 1000 }
const PHONE = { width: 390, height: 844 }

interface Shot {
  name: string
  path: string
  theme?: 'light' | 'dark'
  size?: typeof DESKTOP
  prepare?: (page: Page) => Promise<void>
}

const SHOTS: Shot[] = [
  { name: 'dashboard-light', path: '/dashboard' },
  { name: 'dashboard-dark', path: '/dashboard', theme: 'dark' },
  { name: 'transactions', path: '/transactions?channel=google,meta&min=100' },
  { name: 'campaigns', path: '/campaigns', theme: 'dark' },
  { name: 'campaign', path: '/campaigns/k9' },
  { name: 'clients', path: '/clients', theme: 'dark' },
  {
    name: 'campaign-form',
    path: '/campaigns/k9/edit',
    prepare: (page) => page.getByLabel('Dates').click(),
  },
  { name: 'phone-dashboard', path: '/dashboard', size: PHONE },
  { name: 'phone-campaign', path: '/campaigns/k9', theme: 'dark', size: PHONE },
  { name: 'phone-transactions', path: '/transactions', size: PHONE },
]

await mkdir(folder, { recursive: true })
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL })

async function take({ name, path, theme = 'light', size = DESKTOP, prepare }: Shot) {
  const context = await browser.newContext({
    viewport: size,
    deviceScaleFactor: size === PHONE ? 2 : 1.25,
    colorScheme: theme,
    reducedMotion: 'reduce',
  })
  const page = await context.newPage()
  await page.goto(`${SITE}${path}`)
  await page.getByRole('button', { name: 'Continue as Admin' }).click()
  await page.getByRole('heading', { level: 1 }).waitFor()
  await page.waitForLoadState('networkidle')
  await page.mouse.move(0, 0) // no row stays highlighted
  await prepare?.(page)
  await page.waitForTimeout(1200) // charts and counters finish drawing
  await page.screenshot({ path: `${folder}${name}.png` })
  await context.close()
}

for (const shot of SHOTS) await take(shot)
await browser.close()
