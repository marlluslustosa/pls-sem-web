import { ChevronDown, Play } from 'lucide-react'
import { DropdownMenu, Popover } from 'radix-ui'
import { useMemo, useState } from 'react'
import { useT } from '../i18n.ts'
import { validate, type Issue } from '../model/validate.ts'
import { runEstimate, useAnalysis } from '../state/analysis.ts'
import { useModel, useProject } from '../state/project.ts'
import { useUi } from '../state/ui.ts'

export function useIssues(): Issue[] {
  const { t } = useT()
  const model = useModel()
  const dataset = useProject((s) => s.project?.dataset ?? null)
  const settings = useProject((s) => s.project?.settings)
  return useMemo(() => (model ? validate(model, dataset, t, settings) : []), [model, dataset, t, settings])
}

export function IssueList({ issues, onPick }: { issues: Issue[]; onPick?: () => void }) {
  const set = useUi((s) => s.set)
  return (
    <ul className="issues">
      {issues.map((i, k) => (
        <li key={k} className={i.level}>
          {i.target ? (
            <button className="link" onClick={() => { set({ view: 'model', selection: [i.target!], side: 'properties' }); onPick?.() }}>{i.message}</button>
          ) : i.message}
        </li>
      ))}
    </ul>
  )
}

/** Calcular abre o relatório; se algo impedir, explica o quê em vez de só ficar cinza. */
export function CalculateButton() {
  const { t } = useT()
  const errors = useIssues().filter((i) => i.level === 'error')
  const job = useAnalysis((s) => s.job)
  const hasData = useProject((s) => !!s.project?.dataset)
  const set = useUi((s) => s.set)
  const called = useUi((s) => s.calculate)
  const [why, setWhy] = useState(false)
  const blocked = errors.length > 0

  const estimate = async () => {
    if (await runEstimate()) set({ view: 'report', section: 'summary' })
  }
  return (
    <div className={`calculate ${called ? 'is-called' : ''}`} data-tour="calculate">
      <Popover.Root open={why && blocked} onOpenChange={setWhy}>
        <Popover.Trigger asChild>
          <button
            className={`button primary ${blocked ? 'is-blocked' : ''}`} disabled={!!job}
            onClick={(e) => { if (!blocked) { e.preventDefault(); void estimate() } }}
          >
            <Play />{t('Calcular', 'Calculate')}
          </button>
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content className="popover" align="end" sideOffset={6}>
            <strong>{t('Falta resolver antes de calcular', 'Fix this before calculating')}</strong>
            <IssueList issues={errors} onPick={() => setWhy(false)} />
            <Popover.Arrow className="popover-arrow" />
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
      <DropdownMenu.Root>
        <DropdownMenu.Trigger className="button primary caret-button" disabled={!!job} aria-label={t('Escolher cálculo', 'Choose calculation')}><ChevronDown /></DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content className="menu" align="end" sideOffset={4}>
            <DropdownMenu.Item className="menu-item tall" disabled={blocked} onSelect={() => void estimate()}>
              {t('Algoritmo PLS-SEM', 'PLS-SEM algorithm')}<small>{t('Coeficientes, cargas, R² e critérios de qualidade', 'Coefficients, loadings, R² and quality criteria')}</small>
            </DropdownMenu.Item>
            <DropdownMenu.Item className="menu-item tall" disabled={blocked} onSelect={() => set({ dialog: { id: 'bootstrap' } })}>
              Bootstrapping…<small>{t('Significância e intervalos de confiança', 'Significance and confidence intervals')}</small>
            </DropdownMenu.Item>
            <DropdownMenu.Item className="menu-item tall" disabled={blocked} onSelect={() => set({ dialog: { id: 'predict' } })}>
              PLSpredict…<small>{t('Poder preditivo fora da amostra', 'Out-of-sample predictive power')}</small>
            </DropdownMenu.Item>
            <DropdownMenu.Item className="menu-item tall" disabled={blocked} onSelect={() => set({ dialog: { id: 'more' } })}>
              {t('Mais análises…', 'More analyses…')}<small>{t('Comparar grupos e outras perguntas', 'Compare groups and other questions')}</small>
            </DropdownMenu.Item>
            <DropdownMenu.Item className="menu-item tall" disabled={!hasData} onSelect={() => set({ dialog: { id: 'data-more' } })}>
              {t('Outras análises…', 'Other analyses…')}<small>{t('Só com os dados, sem modelo', 'With the data only, no model')}</small>
            </DropdownMenu.Item>
            <DropdownMenu.Separator className="menu-line" />
            <DropdownMenu.Item className="menu-item" onSelect={() => set({ dialog: { id: 'settings' } })}>{t('Opções do algoritmo…', 'Algorithm options…')}</DropdownMenu.Item>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
    </div>
  )
}
