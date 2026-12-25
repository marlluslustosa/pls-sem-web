import { choleskyInverse, crossInformation, maximize, observedInformation, type Cell, type CellKind, type GroupData, type Structure } from './covariance.ts'
import { saturatedTraces, type Adjusted } from './sem.ts'

/** Um modelo de médias e covariâncias pronto para ajustar. */
export interface Layout { structure: Structure; start: Float64Array }
export type Fitted = Adjusted & { x: Float64Array; structure: Structure; covariance: Float64Array }
/** Ajusta por máxima verossimilhança, com a correção de Yuan-Bentler; nulo quando não converge. */
export function fitted(l: Layout, groups: GroupData[], cases: Float64Array[][], saturated: { f: number; trace: number }, robust = true): Fitted | null {
  const s = l.structure
  const N = groups.reduce((a, g) => a + g.n, 0)
  const sol = maximize(s, groups, l.start)
  if (!sol?.converged) return null
  const df = groups.length * ((s.p * (s.p + 3)) / 2) - s.free
  const chi2 = Math.max(0, N * (-2 * sol.f - saturated.f))
  if (!robust) return { chi2, df, scaling: 1, x: sol.x, structure: s, covariance: new Float64Array(0) }
  const H = observedInformation(s, sol.x, groups)
  const inv = H && choleskyInverse(H, s.free)?.inverse
  if (!inv) return null
  const q = s.free
  const J = crossInformation(s, sol.x, groups, cases)
  const JH = new Float64Array(q * q)
  const V = new Float64Array(q * q)
  for (let i = 0; i < q; i++) for (let k = 0; k < q; k++) if (J[i * q + k]) for (let j = 0; j < q; j++) JH[i * q + j] += J[i * q + k] * inv[k * q + j]
  for (let i = 0; i < q; i++) for (let k = 0; k < q; k++) for (let j = 0; j < q; j++) V[i * q + j] += (inv[i * q + k] * JH[k * q + j]) / N
  let trace = 0
  for (let i = 0; i < q; i++) trace += JH[i * (q + 1)]
  return { chi2, df, scaling: (saturated.trace - trace) / df, x: sol.x, structure: s, covariance: V }
}


/** Os modelos de referência: o saturado e o sem relações, com médias livres. */
export function saturate(groups: GroupData[], cases: Float64Array[][]): { saturated: { f: number; trace: number }; base: Adjusted } | null {
  const p = groups[0].mean.length
  const N = groups.reduce((a, g) => a + g.n, 0)
  const inv = groups.map((g) => choleskyInverse(g.S, p))
  if (inv.some((x) => !x)) return null
  const traces = groups.map((g, i) => saturatedTraces(g, cases[i], inv[i]!.inverse))
  const saturated = { f: groups.reduce((a, g, i) => a + (g.n / N) * (inv[i]!.logDet + p), 0), trace: traces.reduce((a, x) => a + x.full, 0) }
  const baseDf = groups.length * ((p * (p - 1)) / 2)
  const base: Adjusted = {
    df: baseDf, scaling: (saturated.trace - traces.reduce((a, x) => a + x.base, 0)) / baseDf,
    chi2: groups.reduce((a, g, i) => a + g.n * (Array.from({ length: p }, (_, j) => Math.log(g.S[j * (p + 1)])).reduce((x, v) => x + v, 0) - inv[i]!.logDet), 0),
  }
  return { saturated, base }
}

/** Monta um modelo célula por célula: valor fixo, livre ou, com o mesmo nome, igual a outra. */
export function builder(p: number, k: number) {
  const cells: Cell[] = []
  const start: number[] = []
  const shared = new Map<string, number>()
  return {
    fix: (kind: CellKind, r: number, c: number, value: number) => { cells.push({ group: 0, kind, r, c, value, par: -1 }) },
    /** Devolve a posição do parâmetro. */
    free(kind: CellKind, r: number, c: number, value: number, label?: string): number {
      let par = label === undefined ? undefined : shared.get(label)
      if (par === undefined) { par = start.push(value) - 1; if (label !== undefined) shared.set(label, par) }
      cells.push({ group: 0, kind, r, c, value, par })
      return par
    },
    done: (): Layout => ({ structure: { p, k, cells, free: start.length, means: true }, start: Float64Array.from(start) }),
  }
}
