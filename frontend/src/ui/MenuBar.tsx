import { Languages, Play } from 'lucide-react'
import { Menubar } from 'radix-ui'
import type { ReactNode } from 'react'
import { useStore } from 'zustand'
import { copySelection, organize, pasteSelection, removeSelection } from '../editor/actions.ts'
import { engineLabel as engineName } from '../report/names.ts'
import { openedByR } from '../engines/local.ts'
import type { EngineId } from '../engines/types.ts'
import { startTutorial } from '../help/startTutorial.ts'
import { useT, useLangStore } from '../i18n.ts'
import { exportFigure, exportHtml, exportScores, exportWorkbook } from '../report/export.tsx'
import { runEstimate, useAnalysis, useResults } from '../state/analysis.ts'
import { redo, undo, useModel, useProject } from '../state/project.ts'
import { useUi, type View } from '../state/ui.ts'
import { useIssues } from './CalculateButton.tsx'
import { openProjectFile, saveProjectFile } from './files.ts'

function Item({ children, keys, onSelect, disabled }: { children: ReactNode; keys?: string; onSelect: () => void; disabled?: boolean }) {
  return (
    <Menubar.Item className="menu-item" onSelect={onSelect} disabled={disabled}>
      {children}{keys ? <kbd>{keys}</kbd> : null}
    </Menubar.Item>
  )
}
const Line = () => <Menubar.Separator className="menu-line" />

function Menu({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Menubar.Menu>
      <Menubar.Trigger className="menubar-trigger">{label}</Menubar.Trigger>
      <Menubar.Portal><Menubar.Content className="menu" align="start" sideOffset={2}>{children}</Menubar.Content></Menubar.Portal>
    </Menubar.Menu>
  )
}

export function MenuBar() {
  const { t, lang } = useT()
  const setLang = useLangStore((s) => s.setLang)
  const ui = useUi()
  const { set } = ui
  const project = useProject((s) => s.project)
  const close = useProject((s) => s.close)
  const model = useModel()
  const engine = useAnalysis((s) => s.engine)
  const results = useResults()
  const blocked = useIssues().some((i) => i.level === 'error')
  const past = useStore(useProject.temporal, (s) => s.pastStates.length)
  const future = useStore(useProject.temporal, (s) => s.futureStates.length)
  const has = !!project
  const picked = ui.selection.length > 0
  const views: [View, string][] = [['data', t('Dados', 'Data')], ['model', t('Modelo', 'Model')], ['report', t('Relatório', 'Report')]]
  const estimate = async () => { if (await runEstimate()) set({ view: 'report', section: 'summary' }) }

  return (
    <header className="topbar">
      <Menubar.Root className="menubar" aria-label={t('Menu principal', 'Main menu')}>
        <Menu label={t('Arquivo', 'File')}>
          <Item onSelect={() => { close(); set({ dialog: null, selection: [], tutorial: null }) }}>{t('Início', 'Home')}</Item>
          <Item onSelect={() => set({ dialog: { id: 'projects' } })}>{t('Meus projetos…', 'My projects…')}</Item>
          <Item onSelect={() => set({ dialog: { id: 'examples' } })}>{t('Abrir exemplo…', 'Open example…')}</Item>
          <Line />
          <Item onSelect={() => set({ dialog: { id: 'import' } })}>{has && project.dataset ? t('Substituir dados…', 'Replace data…') : t('Importar dados…', 'Import data…')}</Item>
          <Line />
          <Item onSelect={() => openProjectFile(t)}>{t('Abrir arquivo .plsweb…', 'Open .plsweb file…')}</Item>
          <Item onSelect={() => saveProjectFile(t)} disabled={!has} keys="Ctrl S">{t('Salvar arquivo .plsweb', 'Save .plsweb file')}</Item>
          <Line />
          <Item onSelect={() => void exportWorkbook()} disabled={!results.estimate}>{t('Exportar relatório para Excel', 'Export report to Excel')}</Item>
          <Item onSelect={() => exportHtml()} disabled={!results.estimate}>{t('Exportar relatório em HTML', 'Export report as HTML')}</Item>
          <Item onSelect={() => exportScores()} disabled={!results.estimate}>{t('Exportar escores dos constructos (CSV)', 'Export construct scores (CSV)')}</Item>
          <Item onSelect={() => exportFigure('svg')} disabled={!model?.constructs.length}>{t('Exportar figura em SVG', 'Export figure as SVG')}</Item>
          <Item onSelect={() => exportFigure('png')} disabled={!model?.constructs.length}>{t('Exportar figura em PNG', 'Export figure as PNG')}</Item>
        </Menu>
        {has ? (
          <>
            <Menu label={t('Editar', 'Edit')}>
              <Item onSelect={undo} disabled={!past} keys="Ctrl Z">{t('Desfazer', 'Undo')}</Item>
              <Item onSelect={redo} disabled={!future} keys="Ctrl Y">{t('Refazer', 'Redo')}</Item>
              <Line />
              <Item onSelect={() => copySelection(t)} disabled={!picked} keys="Ctrl C">{t('Copiar constructos', 'Copy constructs')}</Item>
              <Item onSelect={() => pasteSelection(t)} disabled={!ui.clipboard} keys="Ctrl V">{t('Colar', 'Paste')}</Item>
              <Item onSelect={() => set({ selection: model?.constructs.map((c) => c.id) ?? [], view: 'model' })} keys="Ctrl A">{t('Selecionar todos os constructos', 'Select all constructs')}</Item>
              <Item onSelect={removeSelection} disabled={!picked} keys="Del">{t('Excluir', 'Delete')}</Item>
              <Line />
              <Item onSelect={() => set({ dialog: { id: 'fromData' } })} disabled={!project.dataset}>{t('Montar a partir dos dados…', 'Build from the data…')}</Item>
              <Item onSelect={() => void organize()} disabled={!model?.constructs.length}>{t('Organizar automaticamente', 'Arrange automatically')}</Item>
            </Menu>
            <Menu label={t('Calcular', 'Calculate')}>
              <Item onSelect={() => void estimate()} disabled={blocked}>{t('Algoritmo PLS-SEM', 'PLS-SEM algorithm')}</Item>
              <Item onSelect={() => set({ dialog: { id: 'bootstrap' } })} disabled={blocked}>Bootstrapping…</Item>
              <Item onSelect={() => set({ dialog: { id: 'predict' } })} disabled={blocked}>PLSpredict…</Item>
              <Line />
              <Item onSelect={() => set({ dialog: { id: 'settings' } })}>{t('Opções do algoritmo…', 'Algorithm options…')}</Item>
            </Menu>
            <Menu label="R">
              <Item onSelect={() => set({ dialog: { id: 'rcode' } })} disabled={blocked}>{t('Ver código R', 'View R code')}</Item>
              <Item onSelect={() => set({ dialog: { id: 'console' } })}>{t('Console R e trazer modelo do R…', 'R console and import model from R…')}</Item>
              <Item onSelect={() => set({ dialog: { id: 'verify' } })} disabled={blocked}>{t('Conferir com o seminr…', 'Check against seminr…')}</Item>
              <Line />
              <Menubar.Label className="menu-label">{t('Motor de cálculo', 'Calculation engine')}</Menubar.Label>
              <Menubar.RadioGroup value={engine} onValueChange={(v) => (v === 'local' ? set({ dialog: { id: 'local' } }) : useAnalysis.getState().setEngine(v as EngineId))}>
                {(['core', 'webr', 'local'] as const).filter((e) => e !== 'webr' || !openedByR).map((e) => (
                  <Menubar.RadioItem key={e} value={e} className="menu-item radio">{engineName(e, t)}{e === 'local' ? '…' : ''}</Menubar.RadioItem>
                ))}
              </Menubar.RadioGroup>
            </Menu>
          </>
        ) : null}
        <Menu label={t('Ajuda', 'Help')}>
          <Item onSelect={() => set({ dialog: { id: 'help', screen: has ? ui.view : 'start' } })} keys="F1">{t('Como usar esta tela', 'How to use this screen')}</Item>
          <Item onSelect={() => set({ dialog: { id: 'videos' } })}>{t('Vídeos', 'Videos')}</Item>
          <Item onSelect={() => void startTutorial()}>{t('Tutorial guiado', 'Guided tutorial')}</Item>
          <Item onSelect={() => set({ dialog: { id: 'smartpls' } })}>{t('Vindo do SmartPLS?', 'Coming from SmartPLS?')}</Item>
          <Item onSelect={() => set({ dialog: { id: 'shortcuts' } })}>{t('Atalhos do teclado', 'Keyboard shortcuts')}</Item>
          <Line />
          <Item onSelect={() => set({ dialog: { id: 'about' } })}>{t('Sobre', 'About')}</Item>
        </Menu>
      </Menubar.Root>

      {has ? (
        <nav className="views" aria-label={t('Telas do projeto', 'Project screens')} data-tour="views">
          {views.map(([v, label]) => (
            <button key={v} aria-current={ui.view === v ? 'page' : undefined} onClick={() => set({ view: v })}>{label}</button>
          ))}
        </nav>
      ) : <span />}

      <div className="topbar-end">
        {has && engine !== 'core' ? <button className="engine" onClick={() => useAnalysis.getState().setEngine('core')} title={t('Voltar ao núcleo rápido', 'Back to the fast core')}>{engineName(engine, t)}</button> : null}
        <button className="tool" onClick={() => set({ dialog: { id: 'videos' } })}><Play /><span>{t('Vídeos', 'Videos')}</span></button>
        <button className="tool" onClick={() => setLang(lang === 'pt' ? 'en' : 'pt')} aria-label={t('Mudar para inglês', 'Switch to Portuguese')}><Languages /><span>{lang === 'pt' ? 'EN' : 'PT'}</span></button>
      </div>
    </header>
  )
}
