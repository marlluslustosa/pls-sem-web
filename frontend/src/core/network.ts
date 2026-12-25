import { cholesky } from './fit.ts'

/** Estado do glasso, reaproveitado de uma penalidade para a outra. */
interface Warm { W: Float64Array; B: Float64Array }

/**
 * Glasso de Friedman, Hastie e Tibshirani, sem penalizar a diagonal: descida por
 * coordenadas em cada coluna, até a covariância estimada parar de mudar.
 */
export function glasso(S: Float64Array, p: number, lambda: number, warm?: Warm, tolerance = 1e-8): Warm & { K: Float64Array } {
  const W = warm ? warm.W : Float64Array.from(S)
  const B = warm ? warm.B : new Float64Array(p * p)
  // Resíduo de cada coluna: soma de W·β, mantida em dia a cada passo.
  const f = new Float64Array(p)
  for (let sweep = 0; sweep < 500; sweep++) {
    let moved = 0
    for (let j = 0; j < p; j++) {
      const at = j * p
      f.fill(0)
      for (let k = 0; k < p; k++) if (k !== j && B[at + k]) { const b = B[at + k]; for (let i = 0; i < p; i++) f[i] += W[k * p + i] * b }
      let all = true
      for (let round = 0; round < 1000; round++) {
        let most = 0
        for (let k = 0; k < p; k++) {
          const old = B[at + k]
          if (k === j || (!all && !old)) continue
          const d = W[k * p + k]
          const u = S[at + k] - f[k] + d * old
          const next = u > lambda ? (u - lambda) / d : u < -lambda ? (u + lambda) / d : 0
          if (next === old) continue
          const step = next - old
          B[at + k] = next
          for (let i = 0; i < p; i++) f[i] += W[k * p + i] * step
          most = Math.max(most, Math.abs(step))
        }
        // Percorre só as ligações ativas e confere todas no fim.
        if (most < tolerance) { if (all) break; all = true } else all = false
      }
      for (let i = 0; i < p; i++) if (i !== j) { moved = Math.max(moved, Math.abs(W[at + i] - f[i])); W[at + i] = W[i * p + j] = f[i] }
    }
    if (moved < tolerance) break
  }
  const K = new Float64Array(p * p)
  for (let j = 0; j < p; j++) {
    let s = W[j * p + j]
    for (let k = 0; k < p; k++) if (k !== j) s -= W[j * p + k] * B[j * p + k]
    K[j * p + j] = 1 / s
    for (let k = 0; k < p; k++) if (k !== j) K[j * p + k] = -B[j * p + k] / s
  }
  for (let i = 0; i < p; i++) for (let j = 0; j < i; j++) { const v = K[i * p + j] && K[j * p + i] ? (K[i * p + j] + K[j * p + i]) / 2 : 0; K[i * p + j] = K[j * p + i] = v }
  return { W, B, K }
}

export interface Network {
  /** Correlações parciais regularizadas, com zeros na diagonal. */
  net: Float64Array
  K: Float64Array
  lambda: number
  ebic: number
  /** A penalidade escolhida é baixa: as ligações mais fracas pedem cuidado. */
  dense: boolean
}
/** Rede pelo glasso, com a penalidade de menor EBIC, como em `qgraph::EBICglasso`. */
export function ebicGlasso(S: Float64Array, p: number, n: number, gamma: number, threshold = false, count = 100, tolerance = 1e-8, early = true): Network | null {
  let top = 0
  for (let i = 0; i < p; i++) for (let j = 0; j < i; j++) top = Math.max(top, Math.abs(S[i * p + j]))
  const full = top > 0 && Number.isFinite(top) ? cholesky(S, p) : null
  if (!full) return null
  // O menor −2L possível, sem penalidade nenhuma.
  let floor = n * p
  for (let i = 0; i < p; i++) floor += 2 * n * Math.log(full[i * p + i])
  const cut = threshold ? Math.log((p * (p - 1)) / 2) / Math.sqrt(n) : 0
  let warm: Warm | undefined
  let best: { K: Float64Array; ebic: number; lambda: number } | null = null
  for (let step = count - 1; step >= 0; step--) {
    const lambda = top * Math.exp(Math.log(0.01) * (1 - step / (count - 1)))
    const g = glasso(S, p, lambda, warm, tolerance)
    warm = g
    const K = g.K
    if (threshold) for (let i = 0; i < K.length; i++) if (i % (p + 1) && Math.abs(K[i]) < cut) K[i] = 0
    const L = cholesky(K, p)
    if (!L) continue
    let [det, trace, edges] = [0, 0, 0]
    for (let i = 0; i < p; i++) { det += 2 * Math.log(L[i * p + i]); for (let j = 0; j < p; j++) { trace += K[i * p + j] * S[i * p + j]; if (j < i && K[i * p + j]) edges++ } }
    const ebic = -n * (det - trace) + edges * Math.log(n) + 4 * edges * gamma * Math.log(p)
    if (!best || ebic <= best.ebic) best = { K, ebic, lambda }
    // Daqui em diante as ligações só aumentam. Se nem o ajuste perfeito pagaria
    // por elas, com folga de um quinto, as penalidades menores não ganham.
    else if (early && !threshold && floor + 0.8 * edges * (Math.log(n) + 4 * gamma * Math.log(p)) > best.ebic) break
  }
  if (!best) return null
  const { K } = best
  const net = new Float64Array(p * p)
  for (let i = 0; i < p; i++) for (let j = 0; j < p; j++) if (i !== j && K[i * p + j]) net[i * p + j] = -K[i * p + j] / Math.sqrt(K[i * p + i] * K[j * p + j])
  return { net, K, lambda: best.lambda, ebic: best.ebic, dense: best.lambda < 0.1 * top }
}

/** Parte da variação de cada nó que os vizinhos dele explicam. */
export function predictability(K: Float64Array, S: Float64Array, p: number): number[] {
  return Array.from({ length: p }, (_, j) => {
    const b = Array.from({ length: p }, (_, k) => (k === j ? 0 : -K[j * p + k] / K[j * p + j]))
    let [one, two] = [0, 0]
    for (let i = 0; i < p; i++) { one += b[i] * S[j * p + i]; for (let k = 0; k < p; k++) two += b[i] * b[k] * S[i * p + k] }
    return Math.max(0, 2 * one - two)
  })
}

export const strength = (net: Float64Array, p: number): number[] => Array.from({ length: p }, (_, i) => { let s = 0; for (let j = 0; j < p; j++) s += Math.abs(net[i * p + j]); return s })
export const influence = (net: Float64Array, p: number): number[] => Array.from({ length: p }, (_, i) => { let s = 0; for (let j = 0; j < p; j++) s += net[i * p + j]; return s })

/** Proximidade e intermediação, com distância igual ao inverso do peso. */
export function pathCentrality(net: Float64Array, p: number): { closeness: number[]; betweenness: number[] } {
  const betweenness = new Array<number>(p).fill(0)
  const closeness = Array.from({ length: p }, (_, s) => {
    // Brandes: caminhos mais curtos a partir de cada nó.
    const dist = new Array<number>(p).fill(Infinity)
    const ways = new Array<number>(p).fill(0)
    const from: number[][] = Array.from({ length: p }, () => [])
    const done = new Array<boolean>(p).fill(false)
    const order: number[] = []
    dist[s] = 0; ways[s] = 1
    for (;;) {
      let v = -1
      for (let i = 0; i < p; i++) if (!done[i] && Number.isFinite(dist[i]) && (v < 0 || dist[i] < dist[v])) v = i
      if (v < 0) break
      done[v] = true
      order.push(v)
      for (let w = 0; w < p; w++) {
        const e = Math.abs(net[v * p + w])
        if (!e || done[w]) continue
        const d = dist[v] + 1 / e
        if (d < dist[w] - 1e-10) { dist[w] = d; ways[w] = ways[v]; from[w] = [v] } else if (Math.abs(d - dist[w]) <= 1e-10) { ways[w] += ways[v]; from[w].push(v) }
      }
    }
    const debt = new Array<number>(p).fill(0)
    for (const w of order.reverse()) { for (const v of from[w]) debt[v] += (ways[v] / ways[w]) * (1 + debt[w]); if (w !== s) betweenness[w] += debt[w] }
    const total = dist.reduce((a, b) => a + b, 0)
    return Number.isFinite(total) && total > 0 ? 1 / total : 0
  })
  return { closeness, betweenness }
}

/**
 * Comunidades por passeios aleatórios de quatro passos (walktrap, de Pons e
 * Latapy), com o corte de maior modularidade. Nó sem ligação fica sozinho.
 */
export function walktrap(net: Float64Array, p: number, steps = 4): { groups: number[]; modularity: number } {
  const A = Float64Array.from(net, Math.abs)
  const linked = strength(A, p)
  const total = linked.reduce((a, b) => a + b, 0)
  if (!total) return { groups: Array.from({ length: p }, (_, i) => i), modularity: 0 }
  // Como no igraph, cada nó tem um laço com o peso médio das suas ligações.
  const loops = Array.from({ length: p }, (_, i) => { let k = 0; for (let j = 0; j < p; j++) if (A[i * p + j]) k++; return k ? linked[i] / k : 1 })
  const degree = linked.map((v, i) => v + loops[i])
  let P = new Float64Array(p * p)
  for (let i = 0; i < p; i++) P[i * p + i] = 1
  for (let s = 0; s < steps; s++) {
    const Q = new Float64Array(p * p)
    for (let i = 0; i < p; i++) for (let k = 0; k < p; k++) { const v = P[i * p + k]; if (v) { const u = v / degree[k]; for (let j = 0; j < p; j++) Q[i * p + j] += u * (j === k ? loops[k] : A[k * p + j]) } }
    P = Q
  }
  interface Group { size: number; walk: Float64Array; near: Map<number, number>; inside: number; ends: number }
  const groups = new Map<number, Group>()
  for (let i = 0; i < p; i++) groups.set(i, { size: 1, walk: P.slice(i * p, i * p + p), near: new Map(), inside: 0, ends: linked[i] })
  const gap = (a: Group, b: Group) => { let d = 0; for (let k = 0; k < p; k++) d += (a.walk[k] - b.walk[k]) ** 2 / degree[k]; return (d * a.size * b.size) / (a.size + b.size) / p }
  for (let i = 0; i < p; i++) for (let j = 0; j < i; j++) if (A[i * p + j]) { const d = gap(groups.get(i)!, groups.get(j)!); groups.get(i)!.near.set(j, d); groups.get(j)!.near.set(i, d) }
  const weight = (a: number[], b: number[]) => { let s = 0; for (const i of a) for (const j of b) s += A[i * p + j]; return s }
  const members = new Map(Array.from({ length: p }, (_, i) => [i, [i]] as [number, number[]]))
  const quality = () => { let q = 0; for (const g of groups.values()) q += g.inside / total - (g.ends / total) ** 2; return q }
  const cut = () => { const out = new Array<number>(p); let c = 0; for (const m of members.values()) { for (const i of m) out[i] = c; c++ } return out }
  let best = { groups: cut(), modularity: quality() }
  for (let id = p; ; id++) {
    let pick: [number, number, number] | null = null
    for (const [a, g] of groups) for (const [b, d] of g.near) if (a < b && (!pick || d < pick[2])) pick = [a, b, d]
    if (!pick) break
    const [a, b, moved] = pick
    const [ga, gb, ma, mb] = [groups.get(a)!, groups.get(b)!, members.get(a)!, members.get(b)!]
    const next: Group = { size: ga.size + gb.size, walk: ga.walk.map((v, k) => (v * ga.size + gb.walk[k] * gb.size) / (ga.size + gb.size)), near: new Map(), inside: ga.inside + gb.inside + 2 * weight(ma, mb), ends: ga.ends + gb.ends }
    for (const c of new Set([...ga.near.keys(), ...gb.near.keys()])) {
      if (c === a || c === b) continue
      const gc = groups.get(c)!
      const [da, db] = [ga.near.get(c), gb.near.get(c)]
      // Atualização de Lance e Williams, ou o cálculo direto quando só um era vizinho.
      const d = da !== undefined && db !== undefined ? ((ga.size + gc.size) * da + (gb.size + gc.size) * db - gc.size * moved) / (next.size + gc.size) : gap(next, gc)
      next.near.set(c, d); gc.near.delete(a); gc.near.delete(b); gc.near.set(id, d)
    }
    groups.delete(a); groups.delete(b); members.delete(a); members.delete(b)
    groups.set(id, next); members.set(id, [...ma, ...mb])
    const q = quality()
    if (q > best.modularity) best = { groups: cut(), modularity: q }
  }
  // Numera as comunidades pela ordem dos nós.
  const seen = new Map<number, number>()
  for (const g of best.groups) if (!seen.has(g)) seen.set(g, seen.size)
  return { groups: best.groups.map((g) => seen.get(g)!), modularity: best.modularity }
}
