import { Copy, Download, Play, RefreshCw } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { record } from '../audit/record.ts'
import type { Estimate } from '../contract/engine.ts'
import { localInfo, openedByR, runLocalCode, setLocalCores, type LocalInfo } from '../engines/local.ts'
import { interruptConsole, onWebrPhase, runWebrCode, webrPhase, type Phase } from '../engines/webr.ts'
import { useT, type T } from '../i18n.ts'
import { rOneLiner, siteUrl, windowsLauncher } from '../launcher/windows.ts'
import { fromR, rModelSchema } from '../model/fromR.ts'
import { engineLabel } from '../report/names.ts'
import type { EngineInput } from '../model/toEngine.ts'
import { uid } from '../model/types.ts'
import { rData, rObjects, rScript, safeNames } from '../report/rcode.ts'
import { comparable, engines, explain, useAnalysis, useResults } from '../state/analysis.ts'
import { allData } from '../stats/columns.ts'
import { allName, dataScript } from '../stats/index.ts'
import { newProject, useModel, useProject } from '../state/project.ts'
import { useUi } from '../state/ui.ts'
import { download, openProject } from '../ui/files.ts'
import { Modal } from '../ui/Modal.tsx'

export function RCode() {
  const { t } = useT()
  const { input, bootstrap, prediction, analyses } = useResults()
  const model = useModel()!
  const toast = useUi((s) => s.toast)
  const dataset = useProject((s) => s.project!.dataset)
  const runs = useProject((s) => s.project!.dataRuns)
  const free = useMemo(() => (dataset && runs ? dataScript(runs, dataset, t) : ''), [dataset, runs, t])
  const code = useMemo(() => [input ? rScript(input, { modelName: model.name, bootstrap, prediction, analyses }, t) : '', free].filter(Boolean).join('\n'), [input, model.name, bootstrap, prediction, analyses, free, t])
  return (
    <Modal
      wide title={t('Código R', 'R code')}
      lead={t('Script em R equivalente ao seu desenho. Anexe-o ao artigo para que outros repitam a análise.', 'R script equivalent to your drawing. Attach it to your paper so others can repeat the analysis.')}
      footer={
        <>
          <button className="button" onClick={() => void navigator.clipboard.writeText(code).then(() => {
            record({ kind: 'copy', what: 'code', title: model.name })
            toast(t('Código copiado.', 'Code copied.'), 'ok')
          })}><Copy />{t('Copiar', 'Copy')}</button>
          <button className="button" onClick={() => {
            record({ kind: 'file', what: 'rdata', name: rObjects(t).dataFile })
            download(rObjects(t).dataFile, rData(input!), 'text/csv;charset=utf-8')
          }} disabled={!input}><Download />{rObjects(t).dataFile}</button>
          {free ? <button className="button" onClick={() => {
            record({ kind: 'file', what: 'rdata', name: allName(t).file })
            download(allName(t).file, allData(dataset!), 'text/csv;charset=utf-8')
          }}><Download />{allName(t).file}</button> : null}
          <button className="button primary" onClick={() => {
            record({ kind: 'file', what: 'rscript', name: rObjects(t).scriptFile })
            download(rObjects(t).scriptFile, code)
          }} disabled={!code}><Download />{rObjects(t).scriptFile}</button>
        </>
      }
    >
      {code ? <pre className="code">{code}</pre> : <p>{t('Complete o modelo para gerar o código.', 'Complete the model to generate the code.')}</p>}
    </Modal>
  )
}

const phaseText = (p: Phase, t: T) =>
  p === 'runtime' ? t('Abrindo o R no navegador…', 'Opening R in the browser…')
  : p === 'packages' ? t('Carregando o seminr…', 'Loading seminr…')
  : p === 'ready' ? t('R pronto.', 'R ready.')
  : p === 'failed' ? t('O R não iniciou.', 'R did not start.')
  : t('O R ainda não foi aberto. Na primeira vez são cerca de 25 MB; depois abre em segundos.', 'R has not been opened yet. The first time downloads about 25 MB; after that it opens in seconds.')

function usePhase(): Phase {
  const [p, set] = useState(webrPhase())
  useEffect(() => onWebrPhase(set), [])
  return p
}

export function RConsole() {
  const { t, lang } = useT()
  const input = useAnalysis((s) => s.input)
  const engine = useAnalysis((s) => s.engine)
  const dataset = useProject((s) => s.project!.dataset)
  const addModel = useProject((s) => s.addModel)
  const { set, toast } = useUi()
  const phase = usePhase()
  const kept = useProject((s) => s.project!.console)
  const setCode = useProject((s) => s.setConsole)
  const [first] = useState(() =>
    input ? `summary(${rObjects(t).model})$paths` : `${rObjects(t).data} <- corp_rep_data\n${rObjects(t).data}[${rObjects(t).data} == -99] <- NA  # ${t('−99 marca resposta ausente', '−99 marks a missing answer')}\n${rObjects(t).model} <- estimate_pls(\n  data = ${rObjects(t).data},\n  measurement_model = constructs(\n    composite("COMP", multi_items("comp_", 1:3)),\n    composite("LIKE", multi_items("like_", 1:3)),\n    composite("CUSL", multi_items("cusl_", 1:3))\n  ),\n  structural_model = relationships(\n    paths(from = c("COMP", "LIKE"), to = "CUSL")\n  )\n)`)
  // O código fica no projeto: fechar a janela ou recarregar a página não o apaga.
  const code = kept ?? first
  const [out, setOut] = useState<{ text: string; error: boolean; model: unknown } | null>(() => {
    const last = useProject.getState().project!.audit.entries.findLast((e) => e.kind === 'console')
    return last && last.code === kept ? { text: last.output, error: last.error, model: null } : null
  })
  const done = (text: string, error: boolean, model: unknown) => {
    record({ kind: 'console', code, output: text.slice(0, 6000), error, engine: local ? 'local' : 'webr' })
    setOut({ text, error, model })
  }
  const [busy, setBusy] = useState(false)
  const local = openedByR || engine === 'local'
  const run = async () => {
    setBusy(true)
    setOut(null)
    try {
      // Colunas com os nomes do usuário; ele escreve o código com os nomes que conhece.
      const columns = (dataset?.columns ?? []).filter((c) => c.kind === 'number').map((c) => ({
        name: c.name, values: c.values.map((v) => (typeof v === 'number' && dataset!.missingCodes.includes(v) ? null : v)),
      }))
      const request = { lang, columns, ...(input ? readableSpec(input) : {}) }
      const r = await (local ? runLocalCode(code, request) : runWebrCode(code, request))
      done(r.output, false, r.model)
    } catch (e) {
      done(explain(e, t), true, null)
    }
    setBusy(false)
  }
  const found = out?.model ? rModelSchema.safeParse(out.model) : null
  const bring = () => {
    if (!found?.success) return
    const { model, absent } = fromR(found.data, dataset, t('Modelo do R', 'Model from R'))
    if (!absent.length) {
      addModel(model)
      set({ dialog: null, view: 'model', selection: [] })
      toast(t('Modelo do R desenhado na tela.', 'Model from R drawn on the canvas.'), 'ok')
      return
    }
    // O modelo usa outros dados: vira um projeto próprio, com os dados que vieram do R.
    const { columns } = found.data
    openProject({
      ...newProject(t('Projeto do R', 'Project from R'), model.name), models: [model], activeModel: model.id,
      dataset: { revision: uid('d'), name: 'R', rows: columns[0]?.values.length ?? 0, missingCodes: [], columns: columns.map((c) => ({ ...c, kind: 'number' as const })) },
    }, 'r')
    toast(t('O modelo usa outros dados e abriu como projeto novo. O anterior está em Meus projetos.', 'The model uses other data and opened as a new project. The previous one is in My projects.'), 'ok')
  }
  return (
    <Modal
      wide title={t('Console R', 'R console')}
      lead={t('Os objetos dados (o seu arquivo) e modelo (o desenho já estimado) estão disponíveis. Se o código criar um modelo do seminr, você pode trazê-lo para a tela.', 'The objects mydata (your file) and model (the estimated drawing) are available. If the code creates a seminr model, you can bring it to the canvas.')}
      footer={
        <>
          <span className="hint grow">{local ? engineLabel('local', t) : phaseText(phase, t)}</span>
          {busy && !local ? <button className="button" onClick={interruptConsole}>{t('Interromper', 'Stop')}</button> : null}
          <button className="button primary" onClick={() => void run()} disabled={busy || !code.trim()}><Play />{busy ? t('Executando…', 'Running…') : t('Executar', 'Run')}</button>
        </>
      }
    >
      <textarea
        className="code-input" value={code} spellCheck={false} aria-label={t('Código R', 'R code')} onChange={(e) => setCode(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && !busy) { e.preventDefault(); void run() } }}
      />
      <p className="hint">{t('Ctrl+Enter executa.', 'Ctrl+Enter runs the code.')} {local ? t('O código roda no R do seu computador, com acesso aos seus arquivos.', 'The code runs in the R on your computer, with access to your files.') : t('O código roda isolado dentro do navegador.', 'The code runs isolated inside the browser.')}</p>
      {found?.success ? (
        <p className="notice ok">
          {t(`O código criou um modelo com ${found.data.constructs.length} constructos.`, `The code created a model with ${found.data.constructs.length} constructs.`)}{' '}
          <button className="button" onClick={bring}>{t('Trazer para a tela', 'Bring to the canvas')}</button>
        </p>
      ) : null}
      {out ? <pre className={`code output ${out.error ? 'error' : ''}`} role="status">{out.text || t('(sem saída)', '(no output)')}</pre> : null}
    </Modal>
  )
}

/** Pedido com os nomes que o usuário conhece, para `modelo` ficar legível no console. */
function readableSpec({ spec, data, label }: EngineInput) {
  const all = [...spec.constructs, ...(spec.dimensions ?? [])]
  const cs = new Map(safeNames(all.map((c) => label[c.id])).map((n, i) => [all[i].id, n]))
  const name = (id: string) => cs.get(id) ?? id
  return {
    data,
    spec: {
      ...spec,
      indicators: spec.indicators.map((i) => label[i]),
      constructs: spec.constructs.map((c) => ({ ...c, id: name(c.id), items: c.items.map((i) => cs.get(i) ?? label[i]) })),
      ...(spec.dimensions ? { dimensions: spec.dimensions.map((c) => ({ ...c, id: name(c.id), items: c.items.map((i) => label[i]) })) } : {}),
      interactions: spec.interactions.map((i) => ({ ...i, iv: name(i.iv), moderator: name(i.moderator) })),
      paths: spec.paths.map(([a, b]) => [name(a), name(b)]),
    },
  }
}

/** Diferença abaixo da qual os dois cálculos são o mesmo número. */
const SAME = 1e-5

/** Compara, número a número, o núcleo rápido com o seminr rodando em R. */
function compare(a: Estimate, b: Estimate): { name: string; count: number; max: number }[] {
  const flat = (v: unknown): (number | null)[] => (Array.isArray(v) ? v.flatMap(flat) : [v as number | null])
  const keys = ['paths', 'loadings', 'weights', 'r2', 'f2', 'alpha', 'rhoA', 'rhoC', 'ave', 'htmt', 'vifItems', 'vifInner'] as const
  return keys.map((k) => {
    const [x, y] = [flat([a[k], a.lower?.[k] ?? []]), flat([b[k], b.lower?.[k] ?? []])]
    let max = 0
    let count = 0
    x.forEach((v, i) => {
      const w = y[i]
      if (v === null && (w === null || w === undefined)) return
      count++
      // Um lado vazio e o outro não é diferença, não coincidência.
      max = v === null || w === null || w === undefined ? Infinity : Math.max(max, Math.abs(v - w))
    })
    return { name: k, count, max }
  })
}

export function Verify() {
  const { t } = useT()
  const input = useAnalysis((s) => s.input)
  const phase = usePhase()
  const [target, setTarget] = useState<'webr' | 'local'>(openedByR ? 'local' : 'webr')
  const [state, setState] = useState<{ rows: ReturnType<typeof compare>; version: string } | { error: string } | 'busy' | null>(null)
  const names: Record<string, string> = {
    paths: t('Coeficientes', 'Coefficients'), loadings: t('Cargas', 'Loadings'), weights: t('Pesos', 'Weights'), r2: 'R²', f2: 'f²',
    alpha: t('Alfa', 'Alpha'), rhoA: 'ρA', rhoC: 'ρC', ave: 'AVE', htmt: 'HTMT', vifItems: t('VIF dos indicadores', 'Indicator VIF'), vifInner: t('VIF interno', 'Inner VIF'),
  }
  const run = async () => {
    if (!input) return
    setState('busy')
    const { spec, data } = comparable(input)
    const signal = new AbortController().signal
    try {
      const [mine, r] = await Promise.all([engines.core.estimate(spec, data, signal), engines[target].estimate(spec, data, signal)])
      const rows = compare(mine, r)
      const max = Math.max(...rows.map((x) => x.max))
      record({ kind: 'verify', target, version: r.engineVersion, same: max < SAME, max: Number.isFinite(max) ? max : -1, values: rows.reduce((s, x) => s + x.count, 0) })
      setState({ rows, version: r.engineVersion })
    } catch (e) {
      setState({ error: explain(e, t) })
    }
  }
  const rows = state && typeof state === 'object' && 'rows' in state ? state.rows : null
  const same = rows?.every((r) => r.max < SAME)
  const sci = (v: number) => (v === Infinity ? t('ausente em um dos lados', 'missing on one side') : v === 0 ? '0' : v.toExponential(1))
  return (
    <Modal
      title={t('Conferir com o seminr', 'Check against seminr')}
      lead={t('Calcula o seu modelo também em R, com o pacote seminr, e compara cada número com o do núcleo rápido.', 'Also calculates your model in R, with the seminr package, and compares each number with the fast core.')}
      footer={<button className="button primary" onClick={() => void run()} disabled={state === 'busy' || !input}><RefreshCw />{state === 'busy' ? t('Calculando…', 'Calculating…') : t('Conferir', 'Check')}</button>}
    >
      <div className="segmented">
        {openedByR ? null : <label><input type="radio" name="verify" checked={target === 'webr'} onChange={() => setTarget('webr')} />{engineLabel('webr', t)}</label>}
        <label><input type="radio" name="verify" checked={target === 'local'} onChange={() => setTarget('local')} />{engineLabel('local', t)}</label>
      </div>
      {input && !comparable(input).same ? <p className="notice">{t('O seminr não faz o tipo de estimação ou os pesos amostrais que você escolheu. A conferência usa o PLS-SEM padrão com o mesmo desenho.', 'seminr does not have the estimation type or the sampling weights you chose. The check uses standard PLS-SEM with the same drawing.')}</p> : null}
      {target === 'webr' ? <p className="hint">{phaseText(phase, t)}</p> : null}
      {state && typeof state === 'object' && 'error' in state ? <p className="notice error" role="alert">{state.error}</p> : null}
      {rows ? (
        <>
          <p className={`notice ${same ? 'ok' : 'error'}`} role="status">
            {same
              ? t(`Todos os números coincidem com o ${(state as { version: string }).version}.`, `All numbers match ${(state as { version: string }).version}.`)
              : t('Há diferenças. Veja a tabela e confira os indicadores com problema.', 'There are differences. See the table and check the problematic indicators.')}
          </p>
          <table className="data compact">
            <thead><tr><th>{t('Resultado', 'Result')}</th><th className="num">{t('Valores', 'Values')}</th><th className="num">{t('Maior diferença', 'Largest difference')}</th></tr></thead>
            <tbody>{rows.filter((r) => r.count).map((r) => <tr key={r.name}><th scope="row">{names[r.name]}</th><td className="num">{r.count}</td><td className="num">{sci(r.max)}</td></tr>)}</tbody>
          </table>
        </>
      ) : null}
    </Modal>
  )
}

export function LocalR() {
  const { t } = useT()
  const { set, toast } = useUi()
  const [info, setInfo] = useState<LocalInfo | null | 'busy'>('busy')
  const check = () => {
    setInfo('busy')
    void localInfo().then(setInfo)
  }
  useEffect(() => {
    void localInfo().then(setInfo)
  }, [])
  const ready = info && info !== 'busy' ? info : null
  const use = () => {
    setLocalCores(ready!.cores)
    useAnalysis.getState().setEngine('local')
    set({ dialog: null })
  }
  const [windows, setWindows] = useState(/Windows/.test(navigator.userAgent))
  const site = siteUrl()
  const line = rOneLiner(site, t)
  const copy = () => navigator.clipboard.writeText(line).then(
    () => toast(t('Linha copiada. Cole no console do R.', 'Line copied. Paste it in the R console.'), 'ok'),
    () => toast(t('O navegador não permitiu copiar.', 'The browser did not allow copying.'), 'error'),
  )
  return (
    <Modal
      title={t('Usar o R do meu computador', 'Use the R on my computer')}
      lead={t('Opcional. O núcleo rápido do navegador dá os mesmos números e costuma terminar antes. Use o R local para conferir com o seminr ou rodar o seu próprio código.', 'Optional. The browser fast core gives the same numbers and usually finishes earlier. Use local R to check against seminr or to run your own code.')}
      footer={openedByR ? (
        <>
          <button className="button" onClick={check} disabled={info === 'busy'}><RefreshCw />{t('Verificar de novo', 'Check again')}</button>
          <button className="button primary" onClick={use} disabled={!ready}>{t('Usar o R local', 'Use local R')}</button>
        </>
      ) : undefined}
    >
      {ready ? (
        <p className="notice ok">{t(`Conectado: R ${ready.r}, seminr ${ready.seminr}, ${ready.cores} ${ready.cores === 1 ? 'núcleo' : 'núcleos'}.`, `Connected: R ${ready.r}, seminr ${ready.seminr}, ${ready.cores} ${ready.cores === 1 ? 'core' : 'cores'}.`)}</p>
      ) : info === 'busy' ? <p>{t('Procurando o R…', 'Looking for R…')}</p> : (
        <>
          <div className="tabs" role="tablist">
            <button role="tab" aria-selected={windows} onClick={() => setWindows(true)}>Windows</button>
            <button role="tab" aria-selected={!windows} onClick={() => setWindows(false)}>{t('Mac, Linux ou RStudio', 'Mac, Linux or RStudio')}</button>
          </div>
          {windows ? (
            <>
              <button className="button primary" onClick={() => download('abrir-plsweb.cmd', windowsLauncher(site, t), 'application/octet-stream')}><Download />{t('Baixar abrir-plsweb.cmd', 'Download abrir-plsweb.cmd')}</button>
              <ol className="howto">
                <li>{t('Dê dois cliques no arquivo baixado.', 'Double-click the downloaded file.')}</li>
                <li>{t('Se aparecer o aviso azul do Windows, clique em Mais informações e em Executar assim mesmo. Ele surge porque o arquivo não tem certificado pago.', 'If the blue Windows warning appears, click More info and then Run anyway. It shows up because the file has no paid certificate.')}</li>
                <li>{t('A ferramenta abre em uma nova aba, já ligada ao R. Deixe a janela preta aberta enquanto usa.', 'The tool opens in a new tab, already connected to R. Keep the black window open while you use it.')}</li>
              </ol>
            </>
          ) : (
            <>
              <p>{t('Cole esta linha no console do R ou do RStudio e tecle Enter:', 'Paste this line in the R or RStudio console and press Enter:')}</p>
              <pre className="code wrap">{line}</pre>
              <p><button className="button" onClick={() => void copy()}><Copy />{t('Copiar', 'Copy')}</button></p>
              <p>{t('A ferramenta abre em uma nova aba, já ligada ao R.', 'The tool opens in a new tab, already connected to R.')}</p>
            </>
          )}
          <p className="hint">{t('Na primeira vez, instala sozinho o que falta e pode levar alguns minutos. Depois, abre em segundos. Só este computador consegue acessá-la.', 'The first time, it installs what is missing and may take a few minutes. After that, it opens in seconds. Only this computer can access it.')}</p>
          <p className="hint">{t('Para levar este projeto, use Exportar, Projeto completo, e Importar na nova aba.', 'To take this project along, use Export, Whole project, and Import in the new tab.')} {t('Ainda não tem o R?', 'No R yet?')} <a href="https://cran.r-project.org/" target="_blank" rel="noreferrer">{t('Baixe no site oficial', 'Get it from the official site')}</a>.</p>
        </>
      )}
    </Modal>
  )
}
