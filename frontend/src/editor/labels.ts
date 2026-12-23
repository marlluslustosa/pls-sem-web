import { formatNumber, formatP, type Lang } from '../i18n.ts'
import type { Results } from '../state/analysis.ts'
import type { EdgeLabel, ItemLabel, NodeLabel } from '../state/ui.ts'
import type { Construct, Model } from '../model/types.ts'

export function stars(p: number | null | undefined): string {
  if (p === null || p === undefined) return ''
  return p < 0.001 ? '***' : p < 0.01 ? '**' : p < 0.05 ? '*' : ' ns'
}

export interface Labels {
  edge(pair: [string, string] | undefined): { text: string; weak: boolean }
  node(c: Construct): string
  items(c: Construct): string[]
}

/** Textos do diagrama para as opções de exibição escolhidas. */
export function diagramLabels(r: Results, o: { edge: EdgeLabel; node: NodeLabel; item: ItemLabel }, lang: Lang): Labels {
  const { estimate: e, input, bootstrap: b } = r
  const at = new Map(e?.ids.map((id, i) => [id, i]))
  const f = (v: number | null | undefined) => formatNumber(v, lang)
  return {
    edge(pair) {
      if (!e || !pair) return { text: '', weak: false }
      const [i, j] = [at.get(pair[0])!, at.get(pair[1])!]
      const s = b?.paths.find((p) => p.from === pair[0] && p.to === pair[1])?.stat
      const weak = !!s && s.p !== null && s.p >= b!.alpha
      const coef = f(e.paths[i][j])
      const text =
        o.edge === 'none' ? ''
        : o.edge === 'f2' ? (e.f2[i][j] === null ? '' : `f² ${f(e.f2[i][j])}`)
        : o.edge === 't' ? (s ? `t ${formatNumber(s.t, lang, 2)}` : coef)
        : o.edge === 'p' ? (s ? `p ${formatP(s.p, lang)}` : coef)
        : o.edge === 'coefP' ? (s ? `${coef} (${formatP(s.p, lang)})` : coef)
        : coef + stars(s?.p)
      return { text, weak }
    },
    node(c) {
      const i = input ? at.get(input.constructId[c.id]) : undefined
      if (!e || i === undefined || o.node === 'none') return ''
      const [v, name] =
        o.node === 'r2' ? [e.r2[i], 'R²']
        : o.node === 'r2adj' ? [e.r2adj[i], 'R² aj.']
        : o.node === 'ave' ? [e.ave[i], 'AVE']
        : o.node === 'rhoC' ? [e.rhoC[i], 'ρC']
        : [e.alpha[i], 'α']
      return v === null ? '' : `${name} ${f(v)}`
    },
    items(c) {
      if (!e || !input || o.item === 'none') return []
      const weights = o.item === 'weight' || (o.item === 'auto' && c.mode === 'B')
      return c.items.map((n) => {
        const k = e.indicators.indexOf(input.itemId[n])
        return k < 0 ? '' : f((weights ? e.weights : e.loadings)[k])
      })
    },
  }
}

export const constructById = (m: Model) => new Map(m.constructs.map((c) => [c.id, c]))
