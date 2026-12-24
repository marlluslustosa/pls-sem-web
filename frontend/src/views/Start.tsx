import { FolderOpen } from 'lucide-react'
import { examples } from '../data/examples.ts'
import { ExampleList, ProjectList, startExample } from '../dialogs/InfoDialogs.tsx'
import { CreditLine } from '../help/Credits.tsx'
import { startTutorial } from '../help/startTutorial.ts'
import { useT } from '../i18n.ts'
import { useUi } from '../state/ui.ts'
import { openProjectFile } from '../ui/files.ts'
import { LiveModel } from './LiveModel.tsx'

export function Start() {
  const { t } = useT()
  const set = useUi((s) => s.set)
  return (
    <main className="start">
      <section className="hero">
        <LiveModel />
        <div className="hero-copy">
          <h1>{t('Modelagem de equações estruturais por mínimos quadrados parciais', 'Partial least squares structural equation modeling')} <span>(PLS-SEM)</span></h1>
          <p>{t('Desenhe o modelo e veja cada coeficiente na hora, no navegador. Seus dados não saem deste computador.', 'Draw the model and see each coefficient right away, in the browser. Your data never leave this computer.')}</p>
          <div className="hero-actions">
            <button className="hero-main" onClick={() => set({ dialog: { id: 'import' } })}>{t('Usar meus dados', 'Use my data')}</button>
            <button className="hero-link" onClick={() => void startExample(examples[0])}>{t('Abrir o exemplo do livro', 'Open the example from the book')}</button>
            <button className="hero-link" onClick={() => void startTutorial()}>{t('Tutorial', 'Tutorial')}</button>
          </div>
        </div>
      </section>
      <div className="start-columns">
        <section>
          <h2>{t('Continuar um projeto', 'Continue a project')}</h2>
          <ProjectList limit={5} />
          <button className="button" onClick={() => openProjectFile(t)}><FolderOpen />{t('Importar projeto (.plsweb)', 'Import project (.plsweb)')}</button>
          <p><button className="link" onClick={() => set({ dialog: { id: 'projects' } })}>{t('Todos os projetos', 'All projects')}</button></p>
          <p className="aside">{t('Usa SmartPLS?', 'Do you use SmartPLS?')} <button className="link" onClick={() => set({ dialog: { id: 'smartpls' } })}>{t('Veja onde fica cada comando', 'See where each command is')}</button></p>
        </section>
        <section>
          <h2>{t('Exemplos da literatura', 'Examples from the literature')}</h2>
          <ExampleList />
        </section>
      </div>
      <CreditLine />
    </main>
  )
}
