import type { EngineData, EngineSpec } from '../contract/engine.ts'
import type { AnalysisId } from '../analyses/compute.ts'
import { anyCompute, type DataAnalysisId } from '../stats/compute.ts'
import { bootstrapChunk, jackknifeChunk } from '../core/bootstrap.ts'
import { estimate } from '../core/estimate.ts'
import { ModelError } from '../core/model.ts'
import { predict, type PredictOptions } from '../core/predict.ts'

export type CoreRequest =
  | { id: number; action: 'load'; spec: EngineSpec; data: EngineData }
  | { id: number; action: 'estimate' }
  | { id: number; action: 'bootstrap'; seed: number; from: number; to: number }
  | { id: number; action: 'jackknife'; from: number; to: number }
  | { id: number; action: 'analysis'; analysis: AnalysisId | DataAnalysisId; options: unknown; from: number; to: number }
  | { id: number; action: 'finish'; analysis: AnalysisId | DataAnalysisId; options: unknown; rows: Float64Array }
  | { id: number; action: 'predict'; options: PredictOptions }

export type CoreReply =
  | { id: number; ok: true; result: unknown }
  | { id: number; ok: false; code: string; message: string }
  | { id: number; progress: number; total: number }

let spec: EngineSpec
let data: EngineData

self.onmessage = (e: MessageEvent<CoreRequest>) => {
  const q = e.data
  const send = (r: CoreReply, transfer: Transferable[] = []) => self.postMessage(r, { transfer })
  try {
    if (q.action === 'load') {
      ;({ spec, data } = q)
      send({ id: q.id, ok: true, result: null })
    } else if (q.action === 'estimate') send({ id: q.id, ok: true, result: estimate(spec, data) })
    else if (q.action === 'bootstrap') {
      const rows = bootstrapChunk(spec, data, q.seed, q.from, q.to)
      send({ id: q.id, ok: true, result: rows }, [rows.buffer as ArrayBuffer])
    } else if (q.action === 'analysis') {
      const rows = anyCompute(q.analysis).chunk(spec, data, q.options, q.from, q.to)
      send({ id: q.id, ok: true, result: rows }, [rows.buffer as ArrayBuffer])
    } else if (q.action === 'finish') send({ id: q.id, ok: true, result: anyCompute(q.analysis).finish(spec, data, q.options, q.rows) })
    else if (q.action === 'jackknife') {
      const rows = jackknifeChunk(spec, data, q.from, q.to)
      send({ id: q.id, ok: true, result: rows }, [rows.buffer as ArrayBuffer])
    } else
      send({
        id: q.id,
        ok: true,
        result: predict(spec, data, q.options, (progress, total) => send({ id: q.id, progress, total })),
      })
  } catch (err) {
    send({
      id: q.id,
      ok: false,
      code: err instanceof ModelError ? err.code : 'unexpected',
      message: err instanceof Error ? err.message : String(err),
    })
  }
}
