// Warns before the site gets too big for Cloudflare's free plan. It never blocks a deploy.
//   npm run check:size      photos, site files and the live database (needs your Cloudflare login)
//   --images-only           just the photos and site files, no network (used automatically by "npm run build")
// The limits below are the free-plan figures at the time of writing: check Cloudflare's pricing page if in doubt.
import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync, statSync } from 'node:fs'
import path from 'node:path'

const LIMITS = {
  imageWarnBytes: 500 * 1024, // bigger photos slow pages down on mobile data
  assetFileBytes: 25 * 1024 * 1024, // Cloudflare refuses a single site file above this
  assetFiles: 20_000, // most files Cloudflare allows in one site
  dbBytes: 500 * 1024 * 1024, // free-plan size of one database
  dbRowsWrittenPerDay: 100_000,
  dbRowsReadPerDay: 5_000_000,
}

const root = path.join(import.meta.dirname, '..')
const warnings = []
const mb = (n) => `${(n / 1048576).toFixed(1)} MB`
const kb = (n) => `${Math.round(n / 1024)} KB`

function walk(dir, found = []) {
  if (!existsSync(dir)) return found
  for (const name of readdirSync(dir)) {
    const p = path.join(dir, name)
    if (statSync(p).isDirectory()) walk(p, found)
    else found.push({ file: path.relative(root, p), size: statSync(p).size })
  }
  return found
}

// ---- Photos and site files
const photos = walk(path.join(root, 'public/images')).filter((f) => /\.(jpe?g|png|webp|gif)$/i.test(f.file))
for (const p of photos.filter((f) => f.size > LIMITS.imageWarnBytes).sort((a, b) => b.size - a.size)) {
  warnings.push(`${p.file} is ${kb(p.size)}. Shrink it with: npm run images:optimize`)
}
const photoTotal = photos.reduce((sum, f) => sum + f.size, 0)
console.log(`Photos: ${photos.length} files, ${mb(photoTotal)}.`)

const site = walk(path.join(root, 'dist'))
if (site.length > 0) {
  const biggest = site.reduce((a, b) => (b.size > a.size ? b : a))
  console.log(`Site files: ${site.length} files, ${mb(site.reduce((s, f) => s + f.size, 0))}. Largest: ${biggest.file} (${mb(biggest.size)}).`)
  if (biggest.size > LIMITS.assetFileBytes * 0.8) warnings.push(`${biggest.file} is close to Cloudflare's ${mb(LIMITS.assetFileBytes)} per-file limit.`)
  if (site.length > LIMITS.assetFiles * 0.8) warnings.push(`The site has ${site.length} files; Cloudflare allows ${LIMITS.assetFiles}.`)
}

// ---- The live database
if (!process.argv.includes('--images-only')) {
  try {
    const wrangler = path.join(root, 'node_modules/wrangler/bin/wrangler.js')
    const out = execFileSync(process.execPath, [wrangler, 'd1', 'info', 'auxesis', '--json', '-c', 'wrangler.jsonc'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
    const db = JSON.parse(out.slice(out.indexOf('{')))
    const pct = (n, limit) => `${((n / limit) * 100).toFixed(2)}%`
    console.log(`Database: ${mb(db.database_size)} of ${mb(LIMITS.dbBytes)} (${pct(db.database_size, LIMITS.dbBytes)}).`)
    console.log(`Last 24 hours: ${db.rows_read_24h} rows read (${pct(db.rows_read_24h, LIMITS.dbRowsReadPerDay)} of the daily limit), ${db.rows_written_24h} rows written (${pct(db.rows_written_24h, LIMITS.dbRowsWrittenPerDay)}).`)
    if (db.database_size > LIMITS.dbBytes * 0.5) warnings.push(`The database is over half of the free ${mb(LIMITS.dbBytes)}. Take a backup (npm run db:backup) and look at what is growing.`)
    if (db.rows_written_24h > LIMITS.dbRowsWrittenPerDay * 0.5) warnings.push('Over half of today\'s free database writes are used. Check for a bot flooding a form.')
    if (db.rows_read_24h > LIMITS.dbRowsReadPerDay * 0.5) warnings.push('Over half of today\'s free database reads are used.')
  } catch {
    console.log('Database: could not be checked (sign in with "npx wrangler login", or this machine is offline).')
  }
}

console.log(warnings.length === 0 ? '\nAll good: nothing close to a limit.' : `\n${warnings.length} thing${warnings.length === 1 ? '' : 's'} to look at:\n- ${warnings.join('\n- ')}`)
