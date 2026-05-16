import { describe, expect, it } from 'vitest'
import { parseRepoInput } from './repo-parser'

describe('parseRepoInput', () => {
  it('parses owner/repo input', () => {
    expect(parseRepoInput('Vitejs/vite')).toEqual({ owner: 'Vitejs', name: 'vite', fullName: 'vitejs/vite' })
  })

  it('parses GitHub repository URLs', () => {
    expect(parseRepoInput('https://github.com/microsoft/typescript')).toEqual({
      owner: 'microsoft',
      name: 'typescript',
      fullName: 'microsoft/typescript',
    })
  })

  it('rejects invalid input', () => {
    expect(() => parseRepoInput('just-one-part')).toThrow('Use owner/repo')
    expect(() => parseRepoInput('https://example.com/acme/radar')).toThrow('Only GitHub')
  })
})
