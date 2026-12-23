import { X } from 'lucide-react'
import { useEffect, useLayoutEffect, useState } from 'react'
import { useT, type Text } from '../i18n.ts'
import { useResults, type Results } from '../state/analysis.ts'
import { useModel } from '../state/project.ts'
import { useUi, type View } from '../state/ui.ts'
import type { Model } from '../model/types.ts'

interface State {
  model: Model | null
  view: View
  results: Results
}
interface Step {
  title: Text
  text: Text
  target?: string
  /** Avança sozinho quando o usuário faz o que foi pedido. */
  done?: (s: State) => boolean
}

const find = (m: Model | null, name: string) => m?.constructs.find((c) => c.name.trim().toUpperCase() === name)
const linked = (m: Model | null, a: string, b: string) => {
  const [x, y] = [find(m, a), find(m, b)]
  return !!x && !!y && !!m?.paths.some((p) => p.source === x.id && p.target === y.id)
}

const steps: Step[] = [
  {
    title: { pt: 'O modelo do livro', en: 'The model from the book' },
    text: { pt: 'Vamos desenhar o modelo simples de reputação corporativa, de Hair e colegas. Competência (COMP) e simpatia (LIKE) explicam satisfação (CUSA) e lealdade (CUSL). Os dados, com 344 respondentes, já estão abertos.', en: 'Let’s draw the simple corporate reputation model by Hair and colleagues. Competence (COMP) and likeability (LIKE) explain satisfaction (CUSA) and loyalty (CUSL). The data, with 344 respondents, are already open.' },
  },
  {
    title: { pt: 'Crie COMP', en: 'Create COMP' }, target: 'indicators',
    text: { pt: 'Digite comp na busca. Clique em comp_1 e, segurando Shift, em comp_3. Arraste os três para a tela e confirme o nome COMP.', en: 'Type comp in the search. Click comp_1 and, holding Shift, comp_3. Drag all three to the canvas and confirm the name COMP.' },
    done: ({ model }) => find(model, 'COMP')?.items.length === 3,
  },
  {
    title: { pt: 'Crie os outros de uma vez', en: 'Create the others at once' }, target: 'canvas',
    text: { pt: 'Clique com o botão direito na tela e escolha Montar a partir dos dados. Deixe marcados só LIKE, CUSA e CUSL e crie os três.', en: 'Right-click the canvas and choose Build from the data. Leave only LIKE, CUSA and CUSL checked and create all three.' },
    done: ({ model }) => ['LIKE', 'CUSA', 'CUSL'].every((n) => !!find(model, n)?.items.length),
  },
  {
    title: { pt: 'Ligue COMP a CUSA', en: 'Link COMP to CUSA' }, target: 'tool-connect',
    text: { pt: 'Clique em Conectar (ou aperte C) e arraste de COMP até CUSA. A seta é a hipótese H1.', en: 'Click Connect (or press C) and drag from COMP to CUSA. The arrow is hypothesis H1.' },
    done: ({ model }) => linked(model, 'COMP', 'CUSA'),
  },
  {
    title: { pt: 'Complete as hipóteses', en: 'Complete the hypotheses' }, target: 'hypotheses',
    text: { pt: 'Faltam quatro: LIKE → CUSA, COMP → CUSL, LIKE → CUSL e CUSA → CUSL. Desenhe ou escreva na aba Hipóteses, por exemplo LIKE -> CUSA.', en: 'Four are left: LIKE → CUSA, COMP → CUSL, LIKE → CUSL and CUSA → CUSL. Draw them or type them in the Hypotheses tab, for example LIKE -> CUSA.' },
    done: ({ model }) => [['LIKE', 'CUSA'], ['COMP', 'CUSL'], ['LIKE', 'CUSL'], ['CUSA', 'CUSL']].every(([a, b]) => linked(model, a, b)),
  },
  {
    title: { pt: 'Calcule', en: 'Calculate' }, target: 'calculate',
    text: { pt: 'Os números já apareceram no desenho: R² de 0,295 em CUSA e 0,562 em CUSL, como no livro. Clique em Calcular para abrir o relatório.', en: 'The numbers are already on the drawing: R² of 0.295 for CUSA and 0.562 for CUSL, as in the book. Click Calculate to open the report.' },
    done: ({ view }) => view === 'report',
  },
  {
    title: { pt: 'Leia os critérios', en: 'Read the criteria' }, target: 'sections',
    text: { pt: 'O Resumo mostra onde olhar primeiro. Abra Confiabilidade e Validade discriminante: cada valor vem com o critério e a fonte.', en: 'The Summary shows where to look first. Open Reliability and Discriminant validity: each value comes with its criterion and source.' },
  },
  {
    title: { pt: 'Teste a significância', en: 'Test the significance' }, target: 'sections',
    text: { pt: 'Em Bootstrapping, clique em Rodar. Para treinar, use 1.000 subamostras. O caminho COMP → CUSL deve sair não significativo.', en: 'Under Bootstrapping, click Run. To practice, use 1,000 subsamples. The path COMP → CUSL should turn out not significant.' },
    done: ({ results }) => !!results.bootstrap,
  },
  {
    title: { pt: 'Pronto', en: 'Done' },
    text: { pt: 'Você fez a análise completa: dados, modelo, cálculo e interpretação. Agora traga os seus dados pelo botão Importar, no alto. O tutorial fica em Ajuda.', en: 'You completed the whole analysis: data, model, calculation and interpretation. Now bring your own data with the Import button at the top. The tutorial stays under Help.' },
  },
]

export function Tutorial() {
  const { t, x } = useT()
  const { tutorial, set, view, dialog } = useUi()
  const model = useModel()
  const results = useResults()
  const [box, setBox] = useState<DOMRect | null>(null)
  const step = tutorial === null ? null : steps[tutorial]
  const complete = !!step?.done?.({ model, view, results })

  useEffect(() => {
    if (!complete || tutorial === null) return
    const id = setTimeout(() => set({ tutorial: tutorial + 1 }), 700)
    return () => clearTimeout(id)
  }, [complete, tutorial, set])

  const target = step?.target
  useLayoutEffect(() => {
    if (!target || dialog) return
    const measure = () => setBox(document.querySelector(`[data-tour="${target}"]`)?.getBoundingClientRect() ?? null)
    const frame = requestAnimationFrame(measure)
    window.addEventListener('resize', measure)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('resize', measure)
    }
  }, [target, dialog, view])

  if (tutorial === null || !step) return null
  const last = tutorial === steps.length - 1
  return (
    <>
      {target && box && !dialog ? <div className="spot" style={{ left: box.left - 4, top: box.top - 4, width: box.width + 8, height: box.height + 8 }} /> : null}
      <aside className="tutorial" aria-label={t('Tutorial guiado', 'Guided tutorial')} aria-live="polite">
        <header>
          <small>{t(`Passo ${tutorial + 1} de ${steps.length}`, `Step ${tutorial + 1} of ${steps.length}`)}</small>
          <button className="tool icon small" aria-label={t('Sair do tutorial', 'Leave the tutorial')} onClick={() => set({ tutorial: null })}><X /></button>
        </header>
        <h2>{x(step.title)}</h2>
        <p>{x(step.text)}</p>
        <footer>
          {tutorial > 1 ? <button className="button" onClick={() => set({ tutorial: tutorial - 1 })}>{t('Voltar', 'Back')}</button> : null}
          {complete ? <b className="done">{t('Feito!', 'Done!')}</b> : (
            <button className={`button ${step.done ? '' : 'primary'}`} onClick={() => set({ tutorial: last ? null : tutorial + 1 })}>
              {last ? t('Concluir', 'Finish') : step.done ? t('Pular este passo', 'Skip this step') : t('Continuar', 'Continue')}
            </button>
          )}
        </footer>
      </aside>
    </>
  )
}
