const githubApiBaseUrl = 'https://api.github.com'
const githubAuthorizeUrl = 'https://github.com/login/oauth/authorize'
const githubAccessTokenUrl = 'https://github.com/login/oauth/access_token'
const sessionCookieName = 'iwpr_session'
const oauthStateCookieName = 'iwpr_oauth_state'
const sessionMaxAgeSeconds = 60 * 60 * 24 * 7

export interface OAuthConfig {
  clientId: string
  clientSecret: string
  redirectUri: string
  appUrl: string
  scope: string
  cookieSecure: boolean
}

interface GitHubUserResponse {
  login: string
  avatar_url: string
  html_url: string
}

interface SessionRecord {
  accessToken: string
  login: string
  avatarUrl: string
  htmlUrl: string
  createdAt: number
}

interface AppContext {
  config: OAuthConfig
  sessions: Map<string, SessionRecord>
  fetch: typeof fetch
  randomId: () => string
}

interface TokenResponse {
  access_token?: string
  error?: string
  error_description?: string
}

function isTokenResponse(value: unknown): value is TokenResponse {
  if (!isRecord(value)) {
    return false
  }

  return (
    (value.access_token === undefined || typeof value.access_token === 'string')
    && (value.error === undefined || typeof value.error === 'string')
    && (value.error_description === undefined || typeof value.error_description === 'string')
  )
}

function isGitHubUserResponse(value: unknown): value is GitHubUserResponse {
  return isRecord(value)
    && typeof value.login === 'string'
    && typeof value.avatar_url === 'string'
    && typeof value.html_url === 'string'
}

function isAllowedGitHubProxyPath(path: string) {
  return /^\/repos\/[^/]+\/[^/]+(?:\/issues)?$/.test(path)
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

export function createApp(options: Partial<AppContext> = {}) {
  const context: AppContext = {
    config: options.config ?? readOAuthConfig(),
    sessions: options.sessions ?? new Map<string, SessionRecord>(),
    fetch: options.fetch ?? fetch,
    randomId: options.randomId ?? createRandomId,
  }

  return (request: Request) => handleRequest(request, context)
}

export async function handleRequest(request: Request, context: AppContext): Promise<Response> {
  const url = new URL(request.url)

  if (url.pathname === '/api/auth/github/start' && request.method === 'GET') {
    return startGitHubAuth(context)
  }

  if (url.pathname === '/api/auth/github/callback' && request.method === 'GET') {
    return completeGitHubAuth(request, context)
  }

  if (url.pathname === '/api/auth/me' && request.method === 'GET') {
    return getCurrentUser(request, context)
  }

  if (url.pathname === '/api/auth/logout' && request.method === 'POST') {
    return logout(request, context)
  }

  if (url.pathname.startsWith('/api/github/') && request.method === 'GET') {
    return proxyGitHubGet(request, context)
  }

  return json({ message: 'Not found.' }, 404)
}

function startGitHubAuth(context: AppContext) {
  if (!isOAuthConfigured(context.config)) {
    return json({ message: 'Set GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET to enable GitHub OAuth.' }, 503)
  }

  const state = context.randomId()
  const authorizeUrl = new URL(githubAuthorizeUrl)
  authorizeUrl.searchParams.set('client_id', context.config.clientId)
  authorizeUrl.searchParams.set('redirect_uri', context.config.redirectUri)
  authorizeUrl.searchParams.set('state', state)
  return redirect(authorizeUrl.toString(), [
    createCookie(oauthStateCookieName, state, {
      httpOnly: true,
      maxAge: 600,
      sameSite: 'Lax',
      secure: context.config.cookieSecure,
    }),
  ])
}

async function completeGitHubAuth(request: Request, context: AppContext) {
  if (!isOAuthConfigured(context.config)) {
    return redirect(`${context.config.appUrl}/?auth=failed`)
  }

  const failureRedirect = () => redirect(`${context.config.appUrl}/?auth=failed`, [clearCookie(oauthStateCookieName, context.config.cookieSecure)])

  const url = new URL(request.url)
  const code = url.searchParams.get('code')
  const state = url.searchParams.get('state')
  const expectedState = readCookie(request.headers.get('cookie'), oauthStateCookieName)

  if (!code || !state || !expectedState || state !== expectedState) {
    return failureRedirect()
  }

  let accessToken: string
  try {
    const tokenResponse = await context.fetch(githubAccessTokenUrl, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        client_id: context.config.clientId,
        client_secret: context.config.clientSecret,
        code,
        redirect_uri: context.config.redirectUri,
      }),
    })

    if (!tokenResponse.ok) {
      return failureRedirect()
    }

    const tokenBody = await tokenResponse.json()
    if (!isTokenResponse(tokenBody) || !tokenBody.access_token || tokenBody.error) {
      return failureRedirect()
    }

    accessToken = tokenBody.access_token
  } catch {
    return failureRedirect()
  }

  let user: GitHubUserResponse
  try {
    user = await fetchGitHubUser(accessToken, context.fetch)
  } catch {
    return failureRedirect()
  }

  const sessionId = context.randomId()
  context.sessions.set(sessionId, {
    accessToken,
    login: user.login,
    avatarUrl: user.avatar_url,
    htmlUrl: user.html_url,
    createdAt: Date.now(),
  })

  return redirect(context.config.appUrl, [
    createCookie(sessionCookieName, sessionId, {
      httpOnly: true,
      maxAge: sessionMaxAgeSeconds,
      sameSite: 'Lax',
      secure: context.config.cookieSecure,
    }),
    clearCookie(oauthStateCookieName, context.config.cookieSecure),
  ])
}

async function getCurrentUser(request: Request, context: AppContext) {
  const session = getSession(request, context)
  if (!session) {
    return json({ authenticated: false })
  }

  return json({
    authenticated: true,
    user: {
      login: session.login,
      avatarUrl: session.avatarUrl,
      htmlUrl: session.htmlUrl,
    },
  })
}

function logout(request: Request, context: AppContext) {
  const sessionId = readCookie(request.headers.get('cookie'), sessionCookieName)
  if (sessionId) {
    context.sessions.delete(sessionId)
  }

  return json(
    { authenticated: false },
    200,
    { 'Set-Cookie': clearCookie(sessionCookieName, context.config.cookieSecure) },
  )
}

async function proxyGitHubGet(request: Request, context: AppContext) {
  const url = new URL(request.url)
  const path = url.pathname.replace(/^\/api\/github/, '')
  if (!isAllowedGitHubProxyPath(path)) {
    return json({ message: 'Not found.' }, 404)
  }

  const githubUrl = new URL(`${githubApiBaseUrl}${path}`)
  githubUrl.search = url.search

  const response = await context.fetch(githubUrl.toString(), {
    headers: githubHeaders(),
  })

  return new Response(response.body, {
    status: response.status,
    headers: copyGitHubResponseHeaders(response.headers),
  })
}

async function fetchGitHubUser(accessToken: string, requestFetch: typeof fetch) {
  const response = await requestFetch(`${githubApiBaseUrl}/user`, {
    headers: githubHeaders(accessToken),
  })

  if (!response.ok) {
    throw new Error('Could not load GitHub user.')
  }

  const user = await response.json()
  if (!isGitHubUserResponse(user)) {
    throw new Error('Could not load GitHub user.')
  }

  return user
}

function getSession(request: Request, context: AppContext) {
  const sessionId = readCookie(request.headers.get('cookie'), sessionCookieName)
  if (!sessionId) {
    return undefined
  }

  const session = context.sessions.get(sessionId)
  if (!session) {
    return undefined
  }

  if (session.createdAt + sessionMaxAgeSeconds * 1000 <= Date.now()) {
    context.sessions.delete(sessionId)
    return undefined
  }

  return session
}

function isOAuthConfigured(config: OAuthConfig) {
  return Boolean(config.clientId && config.clientSecret)
}

function githubHeaders(accessToken?: string) {
  const headers = new Headers({
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
  })

  if (accessToken) {
    headers.set('Authorization', `Bearer ${accessToken}`)
  }

  return headers
}

function copyGitHubResponseHeaders(headers: Headers) {
  const copied = new Headers({ 'Content-Type': headers.get('content-type') ?? 'application/json' })
  for (const header of ['link', 'x-ratelimit-limit', 'x-ratelimit-remaining', 'x-ratelimit-reset']) {
    const value = headers.get(header)
    if (value) {
      copied.set(header, value)
    }
  }
  return copied
}

function json(body: unknown, status = 200, headers?: Record<string, string>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
      ...headers,
    },
  })
}

function redirect(location: string, cookies: string[] = []) {
  const headers = new Headers({ Location: location })
  for (const cookie of cookies) {
    headers.append('Set-Cookie', cookie)
  }
  return new Response(null, { status: 302, headers })
}

function readCookie(cookieHeader: string | null, name: string) {
  if (!cookieHeader) {
    return null
  }

  const cookies = cookieHeader.split(';')
  for (const cookie of cookies) {
    const [rawName, ...rawValue] = cookie.trim().split('=')
    if (rawName === name) {
      return decodeURIComponent(rawValue.join('='))
    }
  }

  return null
}

function createCookie(
  name: string,
  value: string,
  options: { httpOnly: boolean; maxAge: number; sameSite: 'Lax'; secure: boolean },
) {
  const parts = [
    `${name}=${encodeURIComponent(value)}`,
    'Path=/',
    `Max-Age=${options.maxAge}`,
    `SameSite=${options.sameSite}`,
  ]

  if (options.httpOnly) {
    parts.push('HttpOnly')
  }

  if (options.secure) {
    parts.push('Secure')
  }

  return parts.join('; ')
}

function clearCookie(name: string, secure: boolean) {
  return createCookie(name, '', { httpOnly: true, maxAge: 0, sameSite: 'Lax', secure })
}

function createRandomId() {
  return crypto.randomUUID()
}

export function readOAuthConfig(): OAuthConfig {
  const clientId = process.env.GITHUB_CLIENT_ID
  const clientSecret = process.env.GITHUB_CLIENT_SECRET
  const appUrl = process.env.APP_URL ?? 'http://127.0.0.1:5173'
  const redirectUri = process.env.GITHUB_OAUTH_REDIRECT_URI ?? 'http://127.0.0.1:8787/api/auth/github/callback'

  return {
    clientId: clientId ?? '',
    clientSecret: clientSecret ?? '',
    redirectUri,
    appUrl,
    scope: '',
    cookieSecure: process.env.NODE_ENV === 'production',
  }
}
