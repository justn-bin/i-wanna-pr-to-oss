import { describe, expect, it } from 'vitest'
import { createApp, type OAuthConfig } from './app'

const config: OAuthConfig = {
  clientId: 'client-id',
  clientSecret: 'client-secret',
  redirectUri: 'http://127.0.0.1:8787/api/auth/github/callback',
  appUrl: 'http://127.0.0.1:5173',
  scope: '',
  cookieSecure: false,
}

describe('OAuth API app', () => {
  it('starts GitHub OAuth with state stored in an httpOnly cookie and no private-capable scope', async () => {
    const app = createApp({ config: { ...config, scope: 'repo' }, randomId: () => 'state-123' })
    const response = await app(new Request('http://127.0.0.1:8787/api/auth/github/start'))
    const location = response.headers.get('location') ?? ''

    expect(response.status).toBe(302)
    expect(location).toContain('https://github.com/login/oauth/authorize')
    expect(location).toContain('client_id=client-id')
    expect(location).toContain('state=state-123')
    expect(location).not.toContain('scope=')
    expect(response.headers.get('set-cookie')).toContain('iwpr_oauth_state=state-123')
    expect(response.headers.get('set-cookie')).toContain('HttpOnly')
  })

  it('completes OAuth, creates a session, and reports the signed-in user', async () => {
    const fetches: string[] = []
    const authorizations: string[] = []
    const app = createApp({
      config,
      randomId: (() => {
        const ids = ['state-123', 'session-123']
        return () => ids.shift() ?? 'fallback-id'
      })(),
      fetch: async (url, init) => {
        fetches.push(url.toString())
        authorizations.push(new Headers(init?.headers).get('authorization') ?? '')
        if (url.toString().includes('/login/oauth/access_token')) {
          return Response.json({ access_token: 'token-123' })
        }

        return Response.json({ login: 'octocat', avatar_url: 'https://avatars.githubusercontent.com/u/1', html_url: 'https://github.com/octocat' })
      },
    })

    await app(new Request('http://127.0.0.1:8787/api/auth/github/start'))
    const callback = await app(new Request('http://127.0.0.1:8787/api/auth/github/callback?code=abc&state=state-123', {
      headers: { cookie: 'iwpr_oauth_state=state-123' },
    }))
    const sessionCookie = callback.headers.get('set-cookie') ?? ''
    const me = await app(new Request('http://127.0.0.1:8787/api/auth/me', {
      headers: { cookie: sessionCookie },
    }))

    expect(fetches).toEqual(['https://github.com/login/oauth/access_token', 'https://api.github.com/user'])
    expect(authorizations).toEqual(['', 'Bearer token-123'])
    await expect(me.json()).resolves.toMatchObject({ authenticated: true, user: { login: 'octocat' } })
  })

  it('proxies allowed GitHub GET requests without forwarding the session token', async () => {
    const requestedHeaders: string[] = []
    const app = createApp({
      config,
      sessions: new Map([
        ['session-123', {
          accessToken: 'token-123',
          login: 'octocat',
          avatarUrl: 'https://avatars.githubusercontent.com/u/1',
          htmlUrl: 'https://github.com/octocat',
          createdAt: Date.now(),
        }],
      ]),
      fetch: async (_url, init) => {
        requestedHeaders.push(new Headers(init?.headers).get('authorization') ?? '')
        return Response.json([{ id: 1 }], {
          headers: { Link: '<https://api.github.com/repos/acme/radar/issues?page=2>; rel="next"' },
        })
      },
    })

    const response = await app(new Request('http://127.0.0.1:8787/api/github/repos/acme/radar/issues?per_page=100', {
      headers: { cookie: 'iwpr_session=session-123' },
    }))

    expect(requestedHeaders).toEqual([''])
    expect(response.headers.get('link')).toContain('page=2')
    await expect(response.json()).resolves.toEqual([{ id: 1 }])
  })

  it('returns 404 for unsupported GitHub proxy paths without calling fetch', async () => {
    let called = false
    const app = createApp({
      config,
      fetch: async () => {
        called = true
        return Response.json({})
      },
    })

    const response = await app(new Request('http://127.0.0.1:8787/api/github/user'))

    expect(response.status).toBe(404)
    expect(called).toBe(false)
  })

  it('expires sessions based on createdAt and deletes them', async () => {
    const sessions = new Map([
      ['session-123', {
        accessToken: 'token-123',
        login: 'octocat',
        avatarUrl: 'https://avatars.githubusercontent.com/u/1',
        htmlUrl: 'https://github.com/octocat',
        createdAt: Date.now() - (7 * 24 * 60 * 60 * 1000) - 1,
      }],
    ])
    const app = createApp({ config, sessions })

    const response = await app(new Request('http://127.0.0.1:8787/api/auth/me', {
      headers: { cookie: 'iwpr_session=session-123' },
    }))

    expect(sessions.has('session-123')).toBe(false)
    await expect(response.json()).resolves.toEqual({ authenticated: false })
  })

  it('redirects OAuth callback failures and does not create a session for invalid GitHub user payloads', async () => {
    const sessions = new Map<string, {
      accessToken: string
      login: string
      avatarUrl: string
      htmlUrl: string
      createdAt: number
    }>()
    const app = createApp({
      config,
      randomId: (() => {
        const ids = ['state-123', 'session-123']
        return () => ids.shift() ?? 'fallback-id'
      })(),
      sessions,
      fetch: async (url) => {
        if (url.toString().includes('/login/oauth/access_token')) {
          return Response.json({ access_token: 'token-123' })
        }

        return Response.json({ login: 'octocat' })
      },
    })

    await app(new Request('http://127.0.0.1:8787/api/auth/github/start'))
    const response = await app(new Request('http://127.0.0.1:8787/api/auth/github/callback?code=abc&state=state-123', {
      headers: { cookie: 'iwpr_oauth_state=state-123' },
    }))

    expect(response.status).toBe(302)
    expect(response.headers.get('location')).toBe('http://127.0.0.1:5173/?auth=failed')
    expect(response.headers.get('set-cookie')).toContain('iwpr_oauth_state=;')
    expect(sessions.size).toBe(0)
  })

  it('redirects OAuth callback failures and does not create a session when token JSON parsing fails', async () => {
    const sessions = new Map<string, {
      accessToken: string
      login: string
      avatarUrl: string
      htmlUrl: string
      createdAt: number
    }>()
    const app = createApp({
      config,
      randomId: (() => {
        const ids = ['state-123', 'session-123']
        return () => ids.shift() ?? 'fallback-id'
      })(),
      sessions,
      fetch: async (url) => {
        if (url.toString().includes('/login/oauth/access_token')) {
          return new Response('not-json', { status: 200, headers: { 'Content-Type': 'application/json' } })
        }

        return Response.json({ login: 'octocat', avatar_url: 'https://avatars.githubusercontent.com/u/1', html_url: 'https://github.com/octocat' })
      },
    })

    await app(new Request('http://127.0.0.1:8787/api/auth/github/start'))
    const response = await app(new Request('http://127.0.0.1:8787/api/auth/github/callback?code=abc&state=state-123', {
      headers: { cookie: 'iwpr_oauth_state=state-123' },
    }))

    expect(response.status).toBe(302)
    expect(response.headers.get('location')).toBe('http://127.0.0.1:5173/?auth=failed')
    expect(response.headers.get('set-cookie')).toContain('iwpr_oauth_state=;')
    expect(sessions.size).toBe(0)
  })

  it('redirects OAuth callback failures and does not create a session when token fetch fails', async () => {
    const sessions = new Map<string, {
      accessToken: string
      login: string
      avatarUrl: string
      htmlUrl: string
      createdAt: number
    }>()
    const app = createApp({
      config,
      randomId: (() => {
        const ids = ['state-123', 'session-123']
        return () => ids.shift() ?? 'fallback-id'
      })(),
      sessions,
      fetch: async (url) => {
        if (url.toString().includes('/login/oauth/access_token')) {
          throw new Error('network down')
        }

        return Response.json({ login: 'octocat', avatar_url: 'https://avatars.githubusercontent.com/u/1', html_url: 'https://github.com/octocat' })
      },
    })

    await app(new Request('http://127.0.0.1:8787/api/auth/github/start'))
    const response = await app(new Request('http://127.0.0.1:8787/api/auth/github/callback?code=abc&state=state-123', {
      headers: { cookie: 'iwpr_oauth_state=state-123' },
    }))

    expect(response.status).toBe(302)
    expect(response.headers.get('location')).toBe('http://127.0.0.1:5173/?auth=failed')
    expect(response.headers.get('set-cookie')).toContain('iwpr_oauth_state=;')
    expect(sessions.size).toBe(0)
  })
})
