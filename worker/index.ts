import { createApp } from './app.ts'

// Cloudflare runs this for /api/* only. Every other address is served from the built site (see wrangler.jsonc).
export default createApp()
