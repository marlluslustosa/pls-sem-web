import { BookOpen, FileUp, FolderOpen, GraduationCap } from 'lucide-react'
import { examples } from '../data/examples.ts'
import { ExampleList, ProjectList, startExample } from '../dialogs/InfoDialogs.tsx'
import { startTutorial } from '../help/startTutorial.ts'
import { useT } from '../i18n.ts'
import { useUi } from '../state/ui.ts'
import { openProjectFile } from '../ui/files.ts'

export function Start() {
  const { t } = useT()
  const set = useUi((s) => s.set)
  return (
    <main className="start">
      <header>
        <h1>{t('PLS-SEM no navegador, do desenho ao relatório', 'PLS-SEM in the browser, from drawing to report')}</h1>
        <p>{t('Desenhe o modelo, calcule e leia cada critério com a explicação ao lado. Não precisa instalar nada, e os seus dados não saem deste computador.', 'Draw the model, calculate and read each criterion with its explanation. Nothing to install, and your data never leave this computer.')}</p>
      </header>
      <div className="doors">
        <button onClick={() => void startExample(examples[0])}>
          <BookOpen /><b>{t('Abrir o exemplo do livro', 'Open the example from the book')}</b>
          <span>{t('Reputação corporativa, de Hair e colegas, já desenhado e calculado.', 'Corporate reputation, by Hair and colleagues, already drawn and calculated.')}</span>
        </button>
        <button onClick={() => set({ dialog: { id: 'import' } })}>
          <FileUp /><b>{t('Importar meus dados', 'Import my data')}</b>
          <span>{t('CSV ou XLSX, com vírgula ou ponto decimal.', 'CSV or XLSX, with decimal comma or point.')}</span>
        </button>
        <button onClick={() => void startTutorial()}>
          <GraduationCap /><b>{t('Fazer o tutorial guiado', 'Take the guided tutorial')}</b>
          <span>{t('Monte o modelo do livro passo a passo, na própria ferramenta.', 'Build the model from the book step by step, in the tool itself.')}</span>
        </button>
      </div>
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
    </main>
  )
}
