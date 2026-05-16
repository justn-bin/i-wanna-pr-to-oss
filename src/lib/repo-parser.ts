export interface RepoSlug {
  owner: string
  name: string
  fullName: string
}

const repoPartPattern = /^[A-Za-z0-9_.-]+$/

export function parseRepoInput(input: string): RepoSlug {
  const trimmed = input.trim()
  if (!trimmed) {
    throw new Error('Enter a repository like owner/repo.')
  }

  const withoutGitSuffix = trimmed.replace(/\.git$/, '')
  const normalized = withoutGitSuffix.startsWith('http')
    ? parseGitHubUrl(withoutGitSuffix)
    : withoutGitSuffix

  const parts = normalized.replace(/^\/+|\/+$/g, '').split('/')
  if (parts.length !== 2) {
    throw new Error('Use owner/repo or a GitHub repository URL.')
  }

  const [owner, name] = parts
  if (!owner || !name || !repoPartPattern.test(owner) || !repoPartPattern.test(name)) {
    throw new Error('Repository names can only contain letters, numbers, dots, dashes, and underscores.')
  }

  return { owner, name, fullName: `${owner}/${name}`.toLowerCase() }
}

function parseGitHubUrl(input: string) {
  let url: URL
  try {
    url = new URL(input)
  } catch {
    throw new Error('That GitHub URL is not valid.')
  }

  if (url.hostname !== 'github.com' && url.hostname !== 'www.github.com') {
    throw new Error('Only GitHub repository URLs are supported.')
  }

  const [owner, name] = url.pathname.split('/').filter(Boolean)
  if (!owner || !name) {
    throw new Error('Use a GitHub repository URL that includes owner and repo.')
  }

  return `${owner}/${name}`
}
