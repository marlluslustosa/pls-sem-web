import { describe, expect, it } from 'vitest'
import type { T } from '../src/i18n.ts'
import { rOneLiner, windowsLauncher } from '../src/launcher/windows.ts'

const pt: T = (a) => a
const en: T = (_, b) => b

describe('abrir o R local', () => {
  it.each([['pt', pt], ['en', en]])('o .cmd tem só ASCII e termina linhas como o Windows (%s)', (_, t) => {
    const text = windowsLauncher('https://exemplo.org/pls/', t)
    expect([...text].filter((c) => c.charCodeAt(0) > 126)).toEqual([])
    expect(text.replace(/\r\n/g, '')).not.toMatch(/[\r\n]/)
    // Todo desvio tem destino.
    for (const [, label] of text.matchAll(/(?:goto |call :)(\w+)/g)) expect(text).toContain(`\r\n:${label}\r\n`)
  })
  it('acha o R de 64 bits mesmo aberto por um programa de 32 bits', () => {
    // Conferido com o R 4.6.2 para Windows no Wine: sem isto, o cmd de 32 bits não o encontra.
    const text = windowsLauncher('https://exemplo.org/', pt)
    expect(text).toContain('/reg:64')
    expect(text).toContain('%ProgramW6432%')
    expect(text).toContain('chcp 65001 >nul')
  })
  it('põe o endereço da página no arquivo, com % e apóstrofo protegidos', () => {
    expect(windowsLauncher('https://exemplo.org/pls/', pt)).toContain('set "SCRIPT=https://exemplo.org/pls/abrir.R"')
    expect(windowsLauncher("https://exemplo.org/a%20b/d'x/", en)).toContain('set "SCRIPT=https://exemplo.org/a%%20b/d%%27x/abrir.R?en"')
  })
  it('dá a mesma abertura em uma linha', () => {
    expect(rOneLiner('https://exemplo.org/pls/', pt)).toBe('source("https://exemplo.org/pls/abrir.R")')
  })
})
