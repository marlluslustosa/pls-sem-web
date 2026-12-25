import type { EngineData, EngineSpec, Estimate, Prediction } from '../contract/engine.ts'
import type { AnalysisId } from '../analyses/compute.ts'
import { anyCompute, type DataAnalysisId } from '../stats/compute.ts'
import type { CoreReply, CoreRequest } from './core.worker.ts'
import { EngineError, type Engine, type Progress } from './types.ts'

type Body<R> = R extends { id: number } ? Omit<R, 'id'> : never

class CoreWorker {
  private w = new Worker(new URL('./core.worker.ts', import.meta.url), { type: 'module' })
  private next = 1
  private waiting = new Map<number, { ok: (v: unknown) => void; fail: (e: Error) => void; progress?: Progress }>()

  constructor() {
    this.w.onmessage = (e: MessageEvent<CoreReply>) => {
      const r = e.data
      const job = this.waiting.get(r.id)
      if (!job) return
      if ('progress' in r) return job.progress?.(r.progress, r.total)
      this.waiting.delete(r.id)
      if (r.ok) job.ok(r.result)
      else job.fail(new EngineError(r.code, r.message))
    }
    this.w.onerror = (e) => this.stop(new EngineError('unexpected', e.message))
  }

  ask<R>(body: Body<CoreRequest>, progress?: Progress): Promise<R> {
    const id = this.next++
    return new Promise<R>((ok, fail) => {
      this.waiting.set(id, { ok: ok as (v: unknown) => void, fail, progress })
      this.w.postMessage({ ...body, id })
    })
  }

  stop(reason: Error = new DOMException('cancelado', 'AbortError')) {
    this.w.terminate()
    for (const j of this.waiting.values()) j.fail(reason)
    this.waiting.clear()
  }
}

/** Deixa um núcleo livre para a interface continuar respondendo. */
export const coreCount = () => Math.max(1, Math.min(8, (navigator.hardwareConcurrency || 2) - 1))

/** Abre `n` workers com o modelo carregado e encerra todos ao terminar ou cancelar. */
async function withWorkers<R>(n: number, spec: EngineSpec, data: EngineData, signal: AbortSignal, f: (ws: CoreWorker[]) => Promise<R>): Promise<R> {
  signal.throwIfAborted()
  const ws = Array.from({ length: n }, () => new CoreWorker())
  const cancel = () => ws.forEach((w) => w.stop())
  signal.addEventListener('abort', cancel, { once: true })
  try {
    await Promise.all(ws.map((w) => w.ask({ action: 'load', spec, data })))
    return await f(ws)
  } finally {
    signal.removeEventListener('abort', cancel)
    cancel()
  }
}

/** Divide as linhas 1..total entre os workers, em blocos de 50. */
const inParts = (total: number, spec: EngineSpec, data: EngineData, signal: AbortSignal, onProgress: Progress, ask: (w: CoreWorker, from: number, to: number) => Promise<Float64Array>) =>
  withWorkers(Math.min(coreCount(), Math.ceil(total / 50)), spec, data, signal, async (ws) => {
    const parts = new Map<number, Float64Array>()
    let next = 1
    let done = 0
    await Promise.all(
      ws.map(async (w) => {
        while (next <= total) {
          const from = next
          const to = Math.min(total, from + 49)
          next = to + 1
          parts.set(from, await ask(w, from, to))
          done += to - from + 1
          onProgress(done, total)
        }
      }),
    )
    return joinRows(parts)
  })

/** Reestima o modelo sem um caso por vez. Só o núcleo faz: o resultado não depende de sorteio. */
export const jackknife = (spec: EngineSpec, data: EngineData, signal: AbortSignal): Promise<Float64Array> =>
  inParts(data[0].length, spec, data, signal, () => undefined, (w, from, to) => w.ask<Float64Array>({ action: 'jackknife', from, to }))

/** Análises do catálogo. Rodam sempre no núcleo próprio. */
export async function analyze(analysis: AnalysisId | DataAnalysisId, spec: EngineSpec, data: EngineData, options: unknown, onProgress: Progress, signal: AbortSignal): Promise<unknown> {
  const total = anyCompute(analysis).total(options)
  const rows = await inParts(total, spec, data, signal, onProgress, (w, from, to) => w.ask<Float64Array>({ action: 'analysis', analysis, options, from, to }))
  return withWorkers(1, spec, data, signal, ([w]) => w.ask({ action: 'finish', analysis, options, rows }))
}

export const coreEngine: Engine = {
  id: 'core',
  estimate: (spec, data, signal) => withWorkers(1, spec, data, signal, ([w]) => w.ask<Estimate>({ action: 'estimate' })),
  predict: (spec, data, options, onProgress, signal) =>
    withWorkers(1, spec, data, signal, ([w]) => w.ask<Prediction>({ action: 'predict', options }, onProgress)),
  bootstrap: (spec, data, { samples, seed }, onProgress, signal) =>
    inParts(samples, spec, data, signal, onProgress, (w, from, to) => w.ask<Float64Array>({ action: 'bootstrap', seed, from, to })),
  calibrate: (spec, data, signal) =>
    withWorkers(1, spec, data, signal, async ([w]) => {
      // A primeira rodada só aquece o compilador do navegador.
      await w.ask({ action: 'bootstrap', seed: 1, from: 1, to: 30 })
      const t = performance.now()
      await w.ask({ action: 'bootstrap', seed: 1, from: 1, to: 60 })
      // Os workers disputam memória e núcleos físicos; o ganho medido fica perto de 60%.
      return (performance.now() - t) / 60 / Math.max(1, coreCount() * 0.6)
    }),
}

export function joinRows(parts: Map<number, Float64Array>): Float64Array {
  const sorted = [...parts.entries()].sort((a, b) => a[0] - b[0]).map(([, v]) => v)
  const out = new Float64Array(sorted.reduce((s, v) => s + v.length, 0))
  let at = 0
  for (const v of sorted) {
    out.set(v, at)
    at += v.length
  }
  return out
}

/** Estimação contínua enquanto se desenha: um worker fixo; só vale o último pedido. */
export class LiveEstimator {
  private w: CoreWorker | null = null
  private busy = false
  private queued: (() => void) | null = null

  run(spec: EngineSpec, data: EngineData, done: (r: Estimate | EngineError) => void): void {
    const start = async () => {
      this.busy = true
      this.w ??= new CoreWorker()
      try {
        await this.w.ask({ action: 'load', spec, data })
        done(await this.w.ask<Estimate>({ action: 'estimate' }))
      } catch (e) {
        done(e instanceof EngineError ? e : new EngineError('unexpected', String(e)))
      }
      this.busy = false
      const next = this.queued
      this.queued = null
      next?.()
    }
    if (this.busy) this.queued = () => void start()
    else void start()
  }
}
