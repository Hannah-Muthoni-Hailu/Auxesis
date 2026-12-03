// Stops a deploy early, with a plain message, if the database has not been set up yet.
import fs from 'node:fs'
import path from 'node:path'

const config = fs.readFileSync(path.join(import.meta.dirname, '../wrangler.jsonc'), 'utf8')
if (config.includes('PASTE-DATABASE-ID-HERE')) {
  console.error(
    '\nThe database is not set up yet.\n' +
      '1. Run:  npx wrangler d1 create auxesis\n' +
      '2. Copy the database_id it prints into wrangler.jsonc (replace PASTE-DATABASE-ID-HERE).\n' +
      '3. Run the deploy again.\n',
  )
  process.exit(1)
}
