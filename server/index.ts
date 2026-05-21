import { createApp, readOAuthConfig } from './app'

declare const Bun: {
  serve: (options: { port: number; fetch: (request: Request) => Response | Promise<Response> }) => void
}

const port = Number(process.env.PORT ?? 8787)
const app = createApp({ config: readOAuthConfig() })

Bun.serve({
  port,
  fetch: app,
})

console.log(`GitHub OAuth API listening on http://127.0.0.1:${port}`)
