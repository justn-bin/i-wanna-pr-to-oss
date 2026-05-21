export interface AuthUser {
  login: string
  avatarUrl: string
  htmlUrl: string
}

export type AuthSession =
  | { authenticated: true; user: AuthUser }
  | { authenticated: false }

export async function fetchAuthSession(): Promise<AuthSession> {
  const response = await fetch(apiUrl('/api/auth/me'), { credentials: 'include' })
  if (!response.ok) {
    return { authenticated: false }
  }

  return response.json() as Promise<AuthSession>
}

export async function logout() {
  await fetch(apiUrl('/api/auth/logout'), { method: 'POST', credentials: 'include' })
}

function apiUrl(path: string) {
  const origin = typeof window === 'undefined' ? 'http://localhost' : window.location.origin
  return new URL(path, origin).toString()
}
