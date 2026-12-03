// Creates (or resets) a staff account. Run it with:   npm run staff:local
// Anything after that is done from the website's portal, by a signed-in staff member.
import { execFileSync } from 'node:child_process'
import path from 'node:path'
import { hashPassword } from '../worker/password.ts'

const remote = process.argv.includes('--remote')
const email = (process.argv.find((a) => !a.startsWith('-') && a.includes('@')) ?? '').trim()

function askHidden(question) {
  return new Promise((resolve) => {
    process.stdout.write(question)
    const stdin = process.stdin
    stdin.setRawMode?.(true)
    stdin.resume()
    stdin.setEncoding('utf8')
    let text = ''
    stdin.on('data', function onData(ch) {
      for (const c of ch) {
        if (c === '\r' || c === '\n') {
          stdin.setRawMode?.(false)
          stdin.pause()
          stdin.off('data', onData)
          process.stdout.write('\n')
          return resolve(text)
        }
        if (c === '\u0003') process.exit(1)
        if (c === '\u007f' || c === '\b') text = text.slice(0, -1)
        else text += c
      }
    })
  })
}

if (!/^[^\s@']+@[^\s@']+\.[^\s@']+$/.test(email)) {
  console.error('Usage: npm run staff:local -- you@example.com')
  process.exit(1)
}
const password = process.env.AUX_PASSWORD ?? (await askHidden('Choose a password (at least 10 characters): '))
if (password.length < 10) {
  console.error('That password is too short. Use at least 10 characters.')
  process.exit(1)
}

const hash = await hashPassword(password)
const sql =
  `insert into users (id, email, password_hash, is_staff) values (lower(hex(randomblob(16))), '${email}', '${hash}', 1) ` +
  `on conflict (email) do update set password_hash = excluded.password_hash, is_staff = 1;` +
  `delete from sessions where user_id = (select id from users where email = '${email}');`

const wrangler = path.join(import.meta.dirname, '../node_modules/wrangler/bin/wrangler.js')
const config = remote ? 'wrangler.jsonc' : 'wrangler.dev.jsonc'
execFileSync(process.execPath, [wrangler, 'd1', 'execute', 'auxesis', remote ? '--remote' : '--local', '-c', config, '--command', sql], {
  stdio: 'inherit',
})
console.log(`\nStaff account ready: ${email}`)
