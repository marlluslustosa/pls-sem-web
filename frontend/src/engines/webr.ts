import type { WebR } from 'webr'
import {
  estimateSchema, predictSchema, type EngineData, type EngineSpec, type Estimate, type Prediction,
} from '../contract/engine.ts'
import { joinRows } from './core.ts'
import { EngineError, type Engine, type Progress } from './types.ts'

/**
 * R no navegador. Usa o canal PostMessage, que dispensa os cabeçalhos COOP/COEP
 * (eles bloqueariam vídeos incorporados). A contrapartida: não dá para
 * interromper o R no meio de uma conta; cancelar reinicia o motor.
 */
let starting: Promise<WebR> | null = null
let listeners: ((phase: Phase) => void)[] = []
export type Phase = 'idle' | 'runtime' | 'packages' | 'ready' | 'failed'
let phase: Phase = 'idle'

function setPhase(p: Phase) {
  phase = p
  listeners.forEach((f) => f(p))
}
export const webrPhase = () => phase
export function onWebrPhase(f: (p: Phase) => void): () => void {
  listeners.push(f)
  return () => {
    listeners = listeners.filter((g) => g !== f)
  }
}

async function boot(): Promise<WebR> {
  setPhase('runtime')
  const url = (path: string) => new URL(path, document.baseURI).href
  const lib = (await import(/* @vite-ignore */ url('webr/webr.js'))) as typeof import('webr')
  const r = new lib.WebR({ baseUrl: url('webr/'), channelType: lib.ChannelType.PostMessage })
  await r.init()
  setPhase('packages')
  await r.installPackages(['seminr', 'jsonlite'], { repos: url('webr-repo/'), quiet: true })
  const motor = await fetch(url('r/motor.R'))
  if (!motor.ok) throw new Error(`motor.R: ${motor.status}`)
  await r.FS.writeFile('/tmp/motor.R', new Uint8Array(await motor.arrayBuffer()))
  await r.evalRVoid(`source('/tmp/motor.R', encoding = 'UTF-8')`)
  setPhase('ready')
  return r
}

export function startWebR(): Promise<WebR> {
  starting ??= boot().catch((e) => {
    starting = null
    setPhase('failed')
    throw new EngineError('webr', e instanceof Error ? e.message : String(e))
  })
  return starting
}

export async function stopWebR(): Promise<void> {
  const r = starting
  starting = null
  setPhase('idle')
  try {
    ;(await r)?.close()
  } catch {
    // O motor não chegou a iniciar; não há o que fechar.
  }
}

/** Executa um pedido do contrato no motor.R. */
async function call(entry: 'plsweb_executar' | 'plsweb_console', request: unknown, signal?: AbortSignal): Promise<unknown> {
  signal?.throwIfAborted()
  const r = await startWebR()
  signal?.throwIfAborted()
  const cancelled = new Promise<never>((_, fail) =>
    signal?.addEventListener(
      'abort',
      () => {
        void stopWebR()
        fail(new DOMException('cancelado', 'AbortError'))
      },
      { once: true },
    ),
  )
  const work = (async () => {
    await r.FS.writeFile('/tmp/pedido.json', new TextEncoder().encode(JSON.stringify(request)))
    const text = await r.evalRString(
      `${entry}(paste(readLines('/tmp/pedido.json', warn = FALSE, encoding = 'UTF-8'), collapse = ''))`,
    )
    return JSON.parse(text) as { ok: boolean; result: unknown; error: string }
  })()
  const reply = await (signal ? Promise.race([work, cancelled]) : work)
  if (!reply.ok) throw new EngineError('r', reply.error)
  return reply.result
}

export const runMotor = (request: unknown, signal?: AbortSignal) => call('plsweb_executar', request, signal)

export interface ConsoleReply {
  output: string
  model: unknown
}
/** Código do usuário. Interromper é fechar o R: a promessa pendente precisa terminar. */
export async function runWebrCode(code: string, request: object): Promise<ConsoleReply> {
  consoleStop = new AbortController()
  return (await call('plsweb_console', { ...request, code }, consoleStop.signal)) as ConsoleReply
}
let consoleStop: AbortController | null = null
export const interruptConsole = () => consoleStop?.abort()

/** Motor que fala o contrato por uma função de envio; serve ao webR e ao R local. */
export function motorEngine(
  id: 'webr' | 'local',
  send: (request: unknown, signal: AbortSignal) => Promise<unknown>,
  chunk: () => number,
): Engine {
  const rows = async (spec: EngineSpec, data: EngineData, seed: number, from: number, to: number, signal: AbortSignal) => {
    const r = (await send({ action: 'bootstrap', engine: id, spec, data, seed, from, to }, signal)) as { rows: (number | null)[][] }
    return Float64Array.from(r.rows.flat(), (v) => v ?? NaN)
  }
  return {
    id,
    estimate: async (spec, data, signal): Promise<Estimate> =>
      estimateSchema.parse(await send({ action: 'estimate', engine: id, spec, data }, signal)),
    predict: async (spec, data, o, onProgress: Progress, signal): Promise<Prediction> => {
      onProgress(0, 1)
      return predictSchema.parse(await send({ action: 'predict', engine: id, spec, data, ...o }, signal))
    },
    bootstrap: async (spec, data, { samples, seed }, onProgress, signal) => {
      const parts = new Map<number, Float64Array>()
      const size = chunk()
      for (let from = 1; from <= samples; from += size) {
        const to = Math.min(samples, from + size - 1)
        parts.set(from, await rows(spec, data, seed, from, to, signal))
        onProgress(to, samples)
      }
      return joinRows(parts)
    },
    calibrate: async (spec, data, signal) => {
      const n = chunk()
      await rows(spec, data, 1, 1, 1, signal)
      const t = performance.now()
      await rows(spec, data, 1, 1, n, signal)
      return (performance.now() - t) / n
    },
  }
}

export const webrEngine = motorEngine('webr', runMotor, () => 5)
