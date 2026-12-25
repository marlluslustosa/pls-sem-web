import { expect } from 'vitest'

/** Compara estruturas numéricas; `null` precisa coincidir com `null`. */
export function close(actual: unknown, expected: unknown, tolerance: number, where = ''): void {
  if (Array.isArray(expected)) {
    expect((actual as unknown[]).length, where).toBe(expected.length)
    expected.forEach((e, i) => close((actual as unknown[])[i], e, tolerance, `${where}[${i}]`))
  } else if (expected && typeof expected === 'object') {
    for (const [k, e] of Object.entries(expected)) close((actual as Record<string, unknown>)[k], e, tolerance, `${where}.${k}`)
  } else if (typeof expected === 'number' && typeof actual === 'number') {
    if (!(Math.abs(actual - expected) <= tolerance * Math.max(1, Math.abs(expected))))
      expect.fail(`${where}: núcleo ${actual}, seminr ${expected}`)
  } else expect(actual, where).toBe(expected)
}
