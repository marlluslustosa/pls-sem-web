import { FolderOpen, Play, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { examples, openExample, type Example } from '../data/examples.ts'
import { help, shortcuts, smartpls } from '../help/content.ts'
import { startTutorial } from '../help/startTutorial.ts'
import { embed, useVideos } from '../help/videos.ts'
import { translator, useLangStore, useT } from '../i18n.ts'
import { deleteProject, listProjects, loadProject, type ProjectInfo } from '../state/storage.ts'
import { useProject } from '../state/project.ts'
import { useUi } from '../state/ui.ts'
import { openProject, openProjectFile } from '../ui/files.ts'
import { Modal } from '../ui/Modal.tsx'

export async function startExample(e: Example): Promise<void> {
  const { lang } = useLangStore.getState()
  try {
    openProject(await openExample(e, lang))
  } catch {
    const t = translator(lang)
    useUi.getState().toast(t('Não foi possível abrir o exemplo.', 'The example could not be opened.'), 'error')
  }
}

export function ExampleList() {
  const { t, x } = useT()
  return (
    <ul className="cards">
      {examples.map((e) => (
        <li key={e.id}>
          <button onClick={() => void startExample(e)}>
            <b>{x(e.title)}</b>
            <span>{x(e.about)}</span>
            <small>{x(e.source)}</small>
            <span className="card-action">{t('Abrir', 'Open')}</span>
          </button>
        </li>
      ))}
    </ul>
  )
}

export function Examples() {
  const { t } = useT()
  return (
    <Modal wide title={t('Exemplos', 'Examples')} lead={t('Os mesmos modelos e dados usados na literatura. O projeto atual continua salvo em Meus projetos.', 'The same models and data used in the literature. The current project stays saved in My projects.')}>
      <ExampleList />
    </Modal>
  )
}

export function ProjectList({ limit }: { limit?: number }) {
  const { t, lang } = useT()
  const [items, setItems] = useState<ProjectInfo[] | null>(null)
  const [sure, setSure] = useState<string | null>(null)
  const current = useProject((s) => s.project?.id)
  const toast = useUi((s) => s.toast)
  useEffect(() => {
    listProjects().then(setItems, () => setItems([]))
  }, [])
  if (!items) return null
  if (!items.length) return <p className="hint">{t('Nenhum projeto salvo neste navegador ainda.', 'No projects saved in this browser yet.')}</p>
  const open = async (id: string) => {
    const p = await loadProject(id)
    if (p) openProject(p)
    else toast(t('Este projeto está danificado e não pôde ser aberto.', 'This project is damaged and could not be opened.'), 'error')
  }
  return (
    <ul className="projects">
      {items.slice(0, limit).map((p) => (
        <li key={p.id}>
          <button className="project" onClick={() => void open(p.id)}>
            <b>{p.name}</b><small>{new Date(p.updatedAt).toLocaleString(lang === 'pt' ? 'pt-BR' : 'en-US', { dateStyle: 'medium', timeStyle: 'short' })}</small>
          </button>
          {limit || p.id === current ? null : sure === p.id ? (
            <button className="button danger" onClick={() => void deleteProject(p.id).then(() => setItems(items.filter((x) => x.id !== p.id)))}>{t('Excluir de vez', 'Delete for good')}</button>
          ) : (
            <button className="tool icon small" aria-label={t(`Excluir ${p.name}`, `Delete ${p.name}`)} onClick={() => setSure(p.id)}><Trash2 /></button>
          )}
        </li>
      ))}
    </ul>
  )
}

export function Projects() {
  const { t } = useT()
  return (
    <Modal
      title={t('Meus projetos', 'My projects')}
      lead={t('Os projetos são salvos sozinhos neste navegador. Para levar a outro computador, salve o arquivo .plsweb.', 'Projects are saved automatically in this browser. To take one to another computer, save the .plsweb file.')}
      footer={<button className="button" onClick={() => openProjectFile(t)}><FolderOpen />{t('Abrir arquivo .plsweb', 'Open .plsweb file')}</button>}
    >
      <ProjectList />
    </Modal>
  )
}

function Player({ screen }: { screen: string }) {
  const { t, lang } = useT()
  const v = useVideos()[screen]?.[lang]
  const [on, setOn] = useState(false)
  const media = v?.url ? embed(v.url) : null
  if (!media)
    return (
      <div className="player" aria-disabled="true">
        <span className="player-button"><Play /></span>
        <p><b>{t('Vídeo em breve', 'Video coming soon')}</b>{t('Enquanto isso, siga o passo a passo escrito.', 'Meanwhile, follow the written steps.')}</p>
      </div>
    )
  if (!on)
    return (
      <button className="player" onClick={() => setOn(true)}>
        <span className="player-button"><Play /></span>
        <p><b>{v!.title}</b>{v!.duration}</p>
      </button>
    )
  return media.kind === 'frame' ? (
    <iframe className="player-frame" src={`${media.src}?autoplay=1`} title={v!.title} allow="autoplay; fullscreen; picture-in-picture" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />
  ) : <video className="player-frame" src={media.src} controls autoPlay />
}

export function Help({ screen }: { screen: string }) {
  const { t, x } = useT()
  const set = useUi((s) => s.set)
  const topic = help[screen] ?? help.start
  return (
    <Modal
      title={x(topic.title)} lead={x(topic.intro)}
      footer={
        <>
          <button className="button" onClick={() => set({ dialog: { id: 'videos' } })}>{t('Todos os temas', 'All topics')}</button>
          <button className="button" onClick={() => void startTutorial()}>{t('Fazer o tutorial guiado', 'Take the guided tutorial')}</button>
        </>
      }
    >
      <Player screen={screen} />
      <ol className="howto">{topic.steps.map((s) => <li key={s.pt}>{x(s)}</li>)}</ol>
      {topic.tips ? <><h3>{t('Dicas', 'Tips')}</h3><ul className="tips">{topic.tips.map((s) => <li key={s.pt}>{x(s)}</li>)}</ul></> : null}
    </Modal>
  )
}

export function Videos() {
  const { t, x, lang } = useT()
  const set = useUi((s) => s.set)
  const videos = useVideos()
  return (
    <Modal title={t('Vídeos e passo a passo', 'Videos and step by step')} lead={t('Um tema por tela. Os vídeos entram aqui assim que forem publicados.', 'One topic per screen. Videos will appear here as soon as they are published.')}>
      <ul className="projects">
        {Object.entries(help).map(([id, topic]) => {
          const v = videos[id]?.[lang]
          return (
            <li key={id}>
              <button className="project with-icon" onClick={() => set({ dialog: { id: 'help', screen: id } })}>
                <Play /><b>{x(topic.title)}</b><small>{v?.url ? v.duration : t('Vídeo em breve', 'Video coming soon')}</small>
              </button>
            </li>
          )
        })}
      </ul>
    </Modal>
  )
}

export function SmartPls() {
  const { t, x } = useT()
  return (
    <Modal wide title={t('Vindo do SmartPLS?', 'Coming from SmartPLS?')} lead={t('Os gestos e a ordem do relatório são os que você já conhece. Esta tabela mostra onde fica cada comando.', 'The gestures and the order of the report are the ones you already know. This table shows where each command is.')}>
      <table className="data">
        <thead><tr><th>{t('No SmartPLS', 'In SmartPLS')}</th><th>{t('Aqui', 'Here')}</th></tr></thead>
        <tbody>{smartpls.map((r) => <tr key={r.from.en}><th scope="row">{x(r.from)}</th><td>{x(r.here)}</td></tr>)}</tbody>
      </table>
      <p className="hint">{t('Reflexivo usa o Modo A e formativo, o Modo B, como no PLS-SEM padrão. O intervalo de confiança é o percentil. SmartPLS é marca de seus titulares; esta ferramenta não tem vínculo com eles.', 'Reflective uses Mode A and formative, Mode B, as in standard PLS-SEM. The confidence interval is the percentile one. SmartPLS is a trademark of its owners; this tool is not affiliated with them.')}</p>
    </Modal>
  )
}

export function Shortcuts() {
  const { t, x } = useT()
  return (
    <Modal title={t('Atalhos do teclado', 'Keyboard shortcuts')}>
      <table className="data"><tbody>{shortcuts.map((s) => <tr key={s.keys}><td><kbd>{s.keys}</kbd></td><td>{x(s.what)}</td></tr>)}</tbody></table>
    </Modal>
  )
}

export function About() {
  const { t } = useT()
  return (
    <Modal title="PLS-SEM Web">
      <p>{t('Modelagem de equações estruturais por mínimos quadrados parciais no navegador. Versão 1.0.', 'Partial least squares structural equation modeling in the browser. Version 1.0.')}</p>
      <p>{t('O núcleo rápido foi conferido número a número com o pacote seminr 2.5.0 do R, que também pode rodar aqui dentro (menu R, Conferir com o seminr).', 'The fast core was checked number by number against the R package seminr 2.5.0, which can also run in here (R menu, Check against seminr).')}</p>
      <p>
        {t('Software livre, distribuído sob a licença ', 'Free software, distributed under the ')}
        <a href="LICENSE.txt" target="_blank" rel="noreferrer">GNU GPL 3</a>
        {t('. Inclui o R e os pacotes seminr (GPL-3) e jsonlite (MIT).', '. Includes R and the packages seminr (GPL-3) and jsonlite (MIT).')}
      </p>
      <h3>{t('Referências', 'References')}</h3>
      <ul className="tips">
        <li>Hair, J. F., Hult, G. T. M., Ringle, C. M., & Sarstedt, M. (2022). <i>A Primer on Partial Least Squares Structural Equation Modeling (PLS-SEM)</i> (3rd ed.). Sage.</li>
        <li>Hair, J. F., et al. (2021). <i>Partial Least Squares Structural Equation Modeling (PLS-SEM) Using R</i>. Springer.</li>
        <li>Ray, S., Danks, N. P., & Calero Valdez, A. <i>seminr: Building and Estimating Structural Equation Models</i>. {t('Pacote do R', 'R package')}.</li>
        <li>Henseler, J., Ringle, C. M., & Sarstedt, M. (2015). A new criterion for assessing discriminant validity in variance-based structural equation modeling. <i>Journal of the Academy of Marketing Science</i>, 43, 115–135.</li>
        <li>Shmueli, G., et al. (2019). Predictive model assessment in PLS-SEM: guidelines for using PLSpredict. <i>European Journal of Marketing</i>, 53(11), 2322–2347.</li>
        <li>Zhao, X., Lynch, J. G., & Chen, Q. (2010). Reconsidering Baron and Kenny. <i>Journal of Consumer Research</i>, 37(2), 197–206.</li>
      </ul>
    </Modal>
  )
}
