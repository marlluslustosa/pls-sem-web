import { motorEngine, type ConsoleReply } from './webr.ts'
import { EngineError } from './types.ts'

/**
 * R instalado no computador, aberto por `plsweb::abrir()`. A página e a API
 * vêm do mesmo endereço (127.0.0.1), e a chave da sessão chega na URL.
 */
const params = typeof location === 'undefined' ? new URLSearchParams() : new URLSearchParams(location.search)
const key = params.get('chave') ?? (typeof sessionStorage === 'undefined' ? null : sessionStorage.getItem('plsweb.chave'))
if (key && typeof sessionStorage !== 'undefined') {
  sessionStorage.setItem('plsweb.chave', key)
  // A chave não precisa ficar visível nem ir para o histórico.
  if (params.has('chave')) history.replaceState(null, '', location.pathname)
}

/** Página aberta pelo pacote plsweb: tem o R local à mão e não traz o R do navegador. */
export const openedByR = !!key

export interface LocalInfo {
  r: string
  seminr: string
  cores: number
}

async function call(path: string, body: unknown, signal?: AbortSignal): Promise<unknown> {
  let res: Response
  try {
    res = await fetch(new URL(`api/${path}`, document.baseURI), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Plsweb-Chave': key ?? '' },
      body: JSON.stringify(body),
      signal,
    })
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') throw e
    throw new EngineError('offline', 'o R local não respondeu')
  }
  if (!res.ok) throw new EngineError('offline', `o R local respondeu ${res.status}`)
  const reply = (await res.json()) as { ok: boolean; result: unknown; error: string }
  if (!reply.ok) throw new EngineError('r', reply.error)
  return reply.result
}

export async function localInfo(): Promise<LocalInfo | null> {
  if (!key) return null
  try {
    return (await call('estado', {})) as LocalInfo
  } catch {
    return null
  }
}

export const runLocalCode = (code: string, request: object) =>
  call('console', { ...request, code }) as Promise<ConsoleReply>

let cores = 1
export const setLocalCores = (n: number) => {
  cores = n
}
export const localEngine = motorEngine('local', (request, signal) => call('executar', request, signal), () => 10 * cores)
