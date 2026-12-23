import { describe, expect, it } from 'vitest'
import { inSentence, parenthesis, references, screenCite, sortRefs, type RefKey } from '../src/report/references.ts'

describe('citações', () => {
  it('tela, parênteses e frase', () => {
    expect(screenCite('hair2021', '77')).toBe('Hair et al. (2021, p.\u00a077)')
    expect(screenCite('fornell1981')).toBe('Fornell & Larcker (1981)')
    expect(parenthesis([['fornell1981'], ['hair2021', '78']])).toBe('(Fornell; Larcker, 1981; Hair _et al._, 2021, p.\u00a078)')
    expect(inSentence('zhao2010', 'pt')).toBe('Zhao, Lynch e Chen (2010)')
    expect(inSentence('zhao2010', 'en')).toBe('Zhao, Lynch and Chen (2010)')
  })
  it('lista em ordem alfabética, sem repetição e com destaque fechado', () => {
    expect(sortRefs(['zhao2010', 'chin1998', 'zhao2010', 'hair2022', 'fornell1981'])).toEqual(['chin1998', 'fornell1981', 'hair2022', 'zhao2010'])
    for (const k of Object.keys(references) as RefKey[]) {
      const { full, names, year } = references[k]
      expect(full.split('**'), k).toHaveLength(3)
      expect(full.toUpperCase().startsWith(names[0].toUpperCase()), k).toBe(true)
      expect(full, k).toContain(String(year))
    }
  })
})
