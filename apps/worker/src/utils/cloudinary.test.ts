import { describe, expect, it } from 'vitest'
import { cloudinarySignature } from './cloudinary'

describe('cloudinarySignature', () => {
  it('produces a SHA-1 hex signature from sorted params and secret', async () => {
    const result = await cloudinarySignature(
      { timestamp: 1750000000, folder: 'test' },
      'my_secret'
    )
    expect(result).toMatch(/^[a-f0-9]{40}$/)
  })

  it('sorts keys alphabetically before signing', async () => {
    const a = await cloudinarySignature({ b: '2', a: '1' }, 'secret')
    const b = await cloudinarySignature({ a: '1', b: '2' }, 'secret')
    expect(a).toBe(b)
  })

  it('produces different signatures for different secrets', async () => {
    const a = await cloudinarySignature({ folder: 'x', timestamp: 1 }, 'secret_a')
    const b = await cloudinarySignature({ folder: 'x', timestamp: 1 }, 'secret_b')
    expect(a).not.toBe(b)
  })

  it('produces different signatures for different params', async () => {
    const a = await cloudinarySignature({ folder: 'a', timestamp: 1 }, 's')
    const b = await cloudinarySignature({ folder: 'b', timestamp: 1 }, 's')
    expect(a).not.toBe(b)
  })

  it('handles empty params', async () => {
    const result = await cloudinarySignature({}, 'secret')
    expect(result).toMatch(/^[a-f0-9]{40}$/)
  })
})
