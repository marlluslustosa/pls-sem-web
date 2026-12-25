import { Gauge } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import type { Technique } from '../contract/engine.ts'
import { coreCount } from '../engines/core.ts'
import type { EngineId } from '../engines/types.ts'
import { useT, type T } from '../i18n.ts'
import { engines, runBootstrap, runPredict, useAnalysis } from '../state/analysis.ts'
import { useProject } from '../state/project.ts'
import { useUi } from '../state/ui.ts'
import type { Interval } from '../core/bootstrap.ts'
import { engineLabel as engineName } from '../report/names.ts'
import { Modal } from '../ui/Modal.tsx'

export function duration(ms: number, t: T): string {
  const s = ms / 1000
  if (s < 1.5) return t('cerca de 1 segundo', 'about 1 second')
  if (s < 90) return t(`cerca de ${Math.round(s)} segundos`, `about ${Math.round(s)} seconds`)
  const m = s / 60
  if (m < 90) return t(`cerca de ${Math.round(m)} minutos`, `about ${Math.round(m)} minutes`)
  return t(`cerca de ${Math.round(m / 60)} horas`, `about ${Math.round(m / 60)} hours`)
}

/** Balão com o tempo esperado neste computador, medido com o próprio modelo. */
export function TimeEstimate({ samples }: { samples: number }) {
  const { t } = useT()
  const { engine, input } = useAnalysis()
  const [speed, setSpeed] = useState<{ engine: EngineId; key: string; ms: number | null } | null>(null)
  const key = input?.key
  useEffect(() => {
    if (!input) return
    const stop = new AbortController()
    engines[engine].calibrate(input.spec, input.data, stop.signal).then(
      (ms) => setSpeed({ engine, key: input.key, ms }),
      () => !stop.signal.aborted && setSpeed({ engine, key: input.key, ms: null }),
    )
    return () => stop.abort()
  }, [engine, input])
  const current = speed && speed.engine === engine && speed.key === key ? speed : null
  const total = current?.ms ? current.ms * samples : null
  return (
    <div className="balloon" role="status">
      <Gauge aria-hidden="true" />
      <div>
        <b>
          {total !== null ? t(`Neste computador: ${duration(total, t)}`, `On this computer: ${duration(total, t)}`)
            : current ? t('Não foi possível estimar o tempo.', 'The time could not be estimated.')
            : t('Medindo a velocidade deste computador…', 'Measuring the speed of this computer…')}
        </b>
        <p>
          {t('O bootstrapping repete o cálculo milhares de vezes e pode demorar bastante. ', 'Bootstrapping repeats the calculation thousands of times and can take a while. ')}
          {engine === 'core'
            ? t(`Ele roda no seu processador, em ${coreCount()} ${coreCount() === 1 ? 'núcleo' : 'núcleos'}: quanto melhor o computador, mais rápido. Deixe esta aba aberta; dá para continuar usando a ferramenta e cancelar quando quiser.`, `It runs on your processor, on ${coreCount()} ${coreCount() === 1 ? 'core' : 'cores'}: the better the computer, the faster. Keep this tab open; you can go on using the tool and cancel at any time.`)
            : engine === 'webr'
              ? t('O R dentro do navegador é bem mais lento que o núcleo rápido, e os números são os mesmos. Use-o só para conferência, com poucas subamostras.', 'R inside the browser is much slower than the fast core, and the numbers are the same. Use it only for checking, with few subsamples.')
              : t('O R local usa os núcleos do seu computador. O núcleo rápido do navegador costuma terminar antes, com os mesmos números.', 'Local R uses the cores of your computer. The browser fast core usually finishes earlier, with the same numbers.')}
        </p>
        {total !== null && total > 180_000 && engine !== 'core' ? <button className="link" onClick={() => useAnalysis.getState().setEngine('core')}>{t('Trocar para o núcleo rápido', 'Switch to the fast core')}</button> : null}
        {total !== null && total > 120_000 && engine === 'core' ? <p>{t('Para um teste rápido, comece com 1.000 subamostras e use 10.000 no resultado final.', 'For a quick test, start with 1,000 subsamples and use 10,000 for the final result.')}</p> : null}
      </div>
    </div>
  )
}

const int = (v: string, min: number, max: number) => Math.min(max, Math.max(min, Math.round(Number(v) || min)))

function SeedField({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  const { t } = useT()
  return (
    <label className="field">{t('Semente aleatória', 'Random seed')}
      <input type="number" value={value} min={1} max={2000000000} onChange={(e) => onChange(Number(e.target.value))} />
      <span className="hint">{t('A mesma semente repete exatamente o mesmo resultado.', 'The same seed reproduces exactly the same result.')}</span>
    </label>
  )
}

export function BootstrapDialog() {
  const { t } = useT()
  const set = useUi((s) => s.set)
  const engine = useAnalysis((s) => s.engine)
  const [samples, setSamples] = useState(engine === 'webr' ? 100 : 10000)
  const [seed, setSeed] = useState(123)
  const [alpha, setAlpha] = useState(0.05)
  const [tails, setTails] = useState<1 | 2>(2)
  const [interval, setInterval] = useState<Interval>('percentile')
  const start = async () => {
    set({ dialog: null })
    if (await runBootstrap({ samples: int(String(samples), 20, 50000), seed: int(String(seed), 1, 2e9), alpha, tails, interval })) {
      set({ view: 'report', section: 'boot-paths' })
      useUi.getState().toast(t('Bootstrapping concluído.', 'Bootstrapping finished.'), 'ok')
    }
  }
  return (
    <Modal
      title="Bootstrapping" lead={t('Testa a significância dos coeficientes reamostrando os seus dados.', 'Tests the significance of the coefficients by resampling your data.')}
      footer={
        <>
          <button className="button" onClick={() => set({ dialog: null })}>{t('Cancelar', 'Cancel')}</button>
          <button className="button primary" onClick={() => void start()}>{t('Iniciar', 'Start')}</button>
        </>
      }
    >
      <div className="fields">
        <label className="field">{t('Subamostras', 'Subsamples')}
          <input type="number" value={samples} min={20} max={50000} step={100} onChange={(e) => setSamples(Number(e.target.value))} list="samples" />
          <datalist id="samples"><option value="1000" /><option value="5000" /><option value="10000" /></datalist>
          <span className="hint">{t('O livro recomenda 10.000 para o resultado final.', 'The book recommends 10,000 for the final result.')}</span>
        </label>
        <TimeEstimate samples={int(String(samples), 20, 50000)} />
        <div className="columns">
          <label className="field">{t('Tipo de teste', 'Test type')}
            <select value={tails} onChange={(e) => setTails(Number(e.target.value) as 1 | 2)}>
              <option value={2}>{t('Bicaudal', 'Two-tailed')}</option>
              <option value={1}>{t('Unicaudal', 'One-tailed')}</option>
            </select>
          </label>
          <label className="field">{t('Nível de significância', 'Significance level')}
            <select value={alpha} onChange={(e) => setAlpha(Number(e.target.value))}>
              <option value={0.01}>1%</option><option value={0.05}>5%</option><option value={0.1}>10%</option>
            </select>
          </label>
        </div>
        <SeedField value={seed} onChange={setSeed} />
        <details className="more">
          <summary>{t('Mais opções', 'More options')}</summary>
          <label className="field">{t('Intervalo de confiança', 'Confidence interval')}
            <select value={interval} onChange={(e) => setInterval(e.target.value as Interval)}>
              <option value="percentile">{t('Percentil (recomendado)', 'Percentile (recommended)')}</option>
              <option value="bca">{t('Corrigido e acelerado (BCa)', 'Bias-corrected and accelerated (BCa)')}</option>
              <option value="bc">{t('Com correção de viés (BC)', 'Bias-corrected (BC)')}</option>
            </select>
            <span className="hint">{t('O BCa ajusta o intervalo quando as estimativas se distribuem de forma assimétrica.', 'BCa adjusts the interval when the estimates are skewed.')}</span>
          </label>
        </details>
        <p className="hint">{t('Motor', 'Engine')}: {engineName(engine, t)}.</p>
      </div>
    </Modal>
  )
}

export function PredictDialog() {
  const { t } = useT()
  const set = useUi((s) => s.set)
  const engine = useAnalysis((s) => s.engine)
  const n = useProject((s) => s.project?.dataset?.rows ?? 0)
  const [folds, setFolds] = useState(10)
  const [reps, setReps] = useState(engine === 'core' ? 10 : 1)
  const [seed, setSeed] = useState(123)
  const [technique, setTechnique] = useState<Technique>('direct')
  const start = async () => {
    set({ dialog: null })
    if (await runPredict({ folds: int(String(folds), 2, 20), reps: int(String(reps), 1, 50), seed: int(String(seed), 1, 2e9), technique })) {
      set({ view: 'report', section: 'predict-items' })
      useUi.getState().toast(t('PLSpredict concluído.', 'PLSpredict finished.'), 'ok')
    }
  }
  return (
    <Modal
      title="PLSpredict" lead={t('Mede se o modelo prevê casos que não usou na estimação e compara com uma regressão linear simples.', 'Measures whether the model predicts cases it did not use for estimation, compared with a simple linear regression.')}
      footer={
        <>
          <button className="button" onClick={() => set({ dialog: null })}>{t('Cancelar', 'Cancel')}</button>
          <button className="button primary" onClick={() => void start()}>{t('Iniciar', 'Start')}</button>
        </>
      }
    >
      <div className="fields">
        <div className="columns">
          <label className="field">{t('Grupos (folds)', 'Folds')}
            <input type="number" value={folds} min={2} max={20} onChange={(e) => setFolds(Number(e.target.value))} />
            <span className="hint">{t(`Cerca de ${Math.floor(n / int(String(folds), 2, 20))} casos por grupo.`, `About ${Math.floor(n / int(String(folds), 2, 20))} cases per fold.`)}</span>
          </label>
          <label className="field">{t('Repetições', 'Repetitions')}
            <input type="number" value={reps} min={1} max={50} onChange={(e) => setReps(Number(e.target.value))} />
            <span className="hint">{t('Cada uma sorteia uma nova divisão.', 'Each one draws a new split.')}</span>
          </label>
        </div>
        <label className="field">{t('Predição a partir de', 'Predict from')}
          <select value={technique} onChange={(e) => setTechnique(e.target.value as Technique)}>
            <option value="direct">{t('Antecedentes diretos', 'Direct antecedents')}</option>
            <option value="earliest">{t('Antecedentes mais remotos', 'Earliest antecedents')}</option>
          </select>
          <span className="hint">{t('A escolha também define os preditores do modelo linear de comparação.', 'The choice also sets the predictors of the linear benchmark.')}</span>
        </label>
        <SeedField value={seed} onChange={setSeed} />
        <p className="hint">{t('Motor', 'Engine')}: {engineName(engine, t)}.{engine === 'webr' ? ` ${t('Cada repetição leva cerca de 20 segundos.', 'Each repetition takes about 20 seconds.')}` : ''}</p>
      </div>
    </Modal>
  )
}

/** Só aparece quando os dados têm uma coluna que pode ser de pesos. */
function WeightsField({ value, change }: { value?: string; change(v: string | undefined): void }) {
  const { t } = useT()
  const dataset = useProject((s) => s.project!.dataset)
  const models = useProject((s) => s.project!.models)
  const columns = useMemo(() => {
    const used = new Set(models.flatMap((m) => m.constructs.flatMap((c) => c.items)))
    return dataset?.columns.filter((c) => c.kind === 'number' && !used.has(c.name) && c.values.every((v) => v === null || (v as number) >= 0) && c.values.some((v) => (v as number) > 0)).map((c) => c.name) ?? []
  }, [dataset, models])
  if (!columns.length && !value) return null
  return (
    <label className="field">{t('Pesos amostrais', 'Sampling weights')}
      <select value={value ?? ''} onChange={(e) => change(e.target.value || undefined)}>
        <option value="">{t('Nenhum: todos os casos valem o mesmo', 'None: all cases count the same')}</option>
        {columns.map((c) => <option key={c} value={c}>{c}</option>)}
      </select>
      <span className="hint">
        {value
          ? t('Cada caso conta conforme o peso, na estimativa, no bootstrapping e na predição. Casos sem peso ficam de fora.', 'Each case counts according to its weight, in the estimation, in bootstrapping and in prediction. Cases without a weight are left out.')
          : t('Só se a sua pesquisa trouxe uma coluna de pesos, para que a amostra represente a população.', 'Only if your survey came with a column of weights, so that the sample represents the population.')}
      </span>
    </label>
  )
}

export function SettingsDialog() {
  const { t } = useT()
  const set = useUi((s) => s.set)
  const settings = useProject((s) => s.project!.settings)
  const setSettings = useProject((s) => s.setSettings)
  return (
    <Modal title={t('Opções do algoritmo', 'Algorithm options')} footer={<button className="button primary" onClick={() => set({ dialog: null })}>{t('Concluir', 'Done')}</button>}>
      <div className="fields">
        <label className="field">{t('Tipo de estimação', 'Estimation type')}
          <select value={settings.estimation} onChange={(e) => setSettings({ estimation: e.target.value as typeof settings.estimation })}>
            <option value="pls">{t('PLS-SEM padrão (recomendado)', 'Standard PLS-SEM (recommended)')}</option>
            <option value="plsc">{t('PLS consistente (PLSc)', 'Consistent PLS (PLSc)')}</option>
            <optgroup label={t('Casos especiais', 'Special cases')}>
              <option value="ordinal">{t('Itens ordinais, com poucas categorias (ordPLSc)', 'Ordinal items, with few categories (ordPLSc)')}</option>
              <option value="robust">{t('Resistente a casos extremos (PLS robusto)', 'Resistant to extreme cases (robust PLS)')}</option>
              <option value="gsca">{t('Componentes estruturados (GSCA)', 'Structured components (GSCA)')}</option>
              <option value="pca">{t('Componentes principais', 'Principal components')}</option>
              <option value="sum">{t('Soma dos itens', 'Sum of the items')}</option>
            </optgroup>
          </select>
          <span className="hint">
            {{
              pls: t('Na dúvida, fique com o padrão. O PLSc serve quando a teoria trata os constructos como fatores comuns.', 'If in doubt, keep the standard. PLSc is meant for theories that treat constructs as common factors.'),
              plsc: t('Trata os constructos reflexivos como fatores comuns e corrige o efeito do erro de medida nas cargas e nos caminhos. O PLSpredict continua com o PLS-SEM padrão.', 'Treats reflective constructs as common factors and corrects the effect of measurement error on loadings and paths. PLSpredict keeps using standard PLS-SEM.'),
              ordinal: t('PLSc com correlações policóricas, para escalas de 2 a 5 pontos com respostas concentradas. Casos com ausentes saem, e o bootstrapping demora mais.', 'PLSc with polychoric correlations, for 2-to-5-point scales with concentrated answers. Cases with missing values are left out, and bootstrapping takes longer.'),
              robust: t('Usa a ordem das respostas (correlações de Spearman), para que poucos valores extremos não puxem o resultado.', 'Uses the order of the answers (Spearman correlations), so that a few extreme values do not pull the result.'),
              gsca: t('Outro método de componentes: estima mensuração e caminhos com um só critério, em vez de por partes.', 'Another component method: it estimates measurement and paths with a single criterion instead of in parts.'),
              pca: t('Cada constructo vira a primeira componente dos seus itens, sem olhar o resto do modelo.', 'Each construct becomes the first component of its items, regardless of the rest of the model.'),
              sum: t('Todos os itens pesam o mesmo, como numa pontuação de questionário. Bom para comparar com o PLS-SEM.', 'All items weigh the same, as in a questionnaire score. Good for comparison with PLS-SEM.'),
            }[settings.estimation]}
          </span>
        </label>
        {['gsca', 'pca', 'sum'].includes(settings.estimation) ? null : <label className="field">{t('Esquema de ponderação', 'Weighting scheme')}
          <select value={settings.scheme} onChange={(e) => setSettings({ scheme: e.target.value as typeof settings.scheme })}>
            <option value="path">{t('Caminhos (recomendado)', 'Path (recommended)')}</option>
            <option value="factorial">{t('Fatorial', 'Factor')}</option>
            <option value="centroid">{t('Centroide', 'Centroid')}</option>
          </select>
        </label>}
        {settings.estimation === 'ordinal' ? null : <label className="field">{t('Valores ausentes', 'Missing values')}
          <select value={settings.missing} onChange={(e) => setSettings({ missing: e.target.value as typeof settings.missing })}>
            <option value="mean">{t('Substituir pela média', 'Mean replacement')}</option>
            <option value="casewise">{t('Excluir o caso inteiro', 'Casewise deletion')}</option>
          </select>
          <span className="hint">{t('A média é aceitável com menos de 5% de ausentes por indicador.', 'Mean replacement is acceptable with less than 5% missing per indicator.')}</span>
        </label>}
        <WeightsField value={settings.weights} change={(weights) => setSettings({ weights })} />
        <div className="columns">
          <label className="field">{t('Máximo de iterações', 'Maximum iterations')}
            <input type="number" min={1} max={5000} value={settings.maxIterations} onChange={(e) => setSettings({ maxIterations: int(e.target.value, 1, 5000) })} />
          </label>
          <label className="field">{t('Critério de parada', 'Stop criterion')}
            <select value={settings.stopCriterion} onChange={(e) => setSettings({ stopCriterion: Number(e.target.value) })}>
              {[5, 6, 7, 8, 9, 10].map((v) => <option key={v} value={v}>10⁻{'⁰¹²³⁴⁵⁶⁷⁸⁹'[v] ?? '¹⁰'}</option>)}
            </select>
          </label>
        </div>
      </div>
    </Modal>
  )
}
