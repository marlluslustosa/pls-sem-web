import { useState } from 'react'
import { useT } from '../i18n.ts'
import { Modal } from '../ui/Modal.tsx'

export interface CatalogItem { id: string; question: string; lead: string; name: string; open(): void }
export interface CatalogTheme { title: string; items: CatalogItem[] }
const plain = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

function Cards({ items }: { items: CatalogItem[] }) {
  return (
    <ul className="cards">
      {items.map((x) => (
        <li key={x.id}><button onClick={x.open}><b>{x.question}</b><span>{x.lead}</span><span className="card-action">{x.name}</span></button></li>
      ))}
    </ul>
  )
}
/** Análises pela pergunta que respondem. `folded` mostra primeiro só os temas, quando são muitas. */
export function Catalog({ title, lead, themes, folded }: { title: string; lead: string; themes: CatalogTheme[]; folded?: boolean }) {
  const { t } = useT()
  const [find, setFind] = useState('')
  const words = plain(find).split(/\s+/).filter(Boolean)
  const shown = themes.filter((x) => x.items.length)
  const found = shown.flatMap((x) => x.items.filter((i) => words.every((w) => plain(`${x.title} ${i.question} ${i.lead} ${i.name}`).includes(w))))
  return (
    <Modal wide title={title} lead={lead}>
      <input type="search" className="find" value={find} placeholder={t('Buscar: média, grupo, tempo…', 'Search: mean, group, time…')} aria-label={t('Buscar análise', 'Search analysis')} onChange={(e) => setFind(e.target.value)} />
      {words.length ? found.length ? <Cards items={found} /> : <p className="notice">{t('Nada encontrado. Tente outra palavra ou apague a busca para ver os temas.', 'Nothing found. Try another word or clear the search to see the topics.')}</p>
        : shown.map((x) => (folded ? (
          <details key={x.title} className="fold">
            <summary><b>{x.title}</b><span>{x.items.map((i) => i.name).join(' · ')}</span></summary>
            <Cards items={x.items} />
          </details>
        ) : <section key={x.title} className="theme"><h3>{x.title}</h3><Cards items={x.items} /></section>))}
    </Modal>
  )
}
