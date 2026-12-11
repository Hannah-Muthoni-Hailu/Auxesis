// Saves a copy of the live database to this computer. Run it with:   npm run db:backup
// The file holds real names, phone numbers and password hashes: keep it private and never commit it.
// (The "backups" folder is ignored by git.)
import { execFileSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import path from 'node:path'

const dir = path.join(import.meta.dirname, '../backups')
mkdirSync(dir, { recursive: true })
const stamp = new Date().toISOString().slice(0, 19).replace('T', '_').replaceAll(':', '-')
const file = path.join(dir, `auxesis-${stamp}.sql`)

const wrangler = path.join(import.meta.dirname, '../node_modules/wrangler/bin/wrangler.js')
execFileSync(process.execPath, [wrangler, 'd1', 'export', 'auxesis', '--remote', '-c', 'wrangler.jsonc', '--output', file], { stdio: 'inherit' })
console.log(`\nBackup saved: ${file}\nKeep it somewhere private. It contains personal details.`)
