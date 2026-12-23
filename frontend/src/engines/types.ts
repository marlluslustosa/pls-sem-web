import type { EngineData, EngineSpec, Estimate, Prediction } from '../contract/engine.ts'
import type { PredictOptions } from '../core/predict.ts'

export type EngineId = 'core' | 'webr' | 'local'

export class EngineError extends Error {
  readonly code: string
  constructor(code: string, message: string) {
    super(message)
    this.name = 'EngineError'
    this.code = code
  }
}

export type Progress = (done: number, total: number) => void

/** Os três motores fazem o mesmo trabalho e devolvem o mesmo formato. */
export interface Engine {
  id: EngineId
  estimate(spec: EngineSpec, data: EngineData, signal: AbortSignal): Promise<Estimate>
  /** Subamostras 1..samples, uma por linha, na ordem de `bootstrapLayout`. */
  bootstrap(
    spec: EngineSpec, data: EngineData, o: { samples: number; seed: number }, onProgress: Progress, signal: AbortSignal,
  ): Promise<Float64Array>
  predict(spec: EngineSpec, data: EngineData, o: PredictOptions, onProgress: Progress, signal: AbortSignal): Promise<Prediction>
  /** Mede, neste computador, o tempo de uma subamostra em milissegundos já dividido pelos núcleos. */
  calibrate(spec: EngineSpec, data: EngineData, signal: AbortSignal): Promise<number>
}
