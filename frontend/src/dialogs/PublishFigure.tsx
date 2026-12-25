import { useMemo, useState } from 'react'
import { record } from '../audit/record.ts'
import { useT } from '../i18n.ts'
import { drawFigure } from '../report/export.tsx'
import { toPng } from '../report/figure.tsx'
import { restyle, withDpi, type FigureStyle } from '../report/publication.ts'
import { useUi } from '../state/ui.ts'
import { download } from '../ui/files.ts'
import { Modal } from '../ui/Modal.tsx'

const WIDTHS = { one: 8.5, two: 17 }

/** Figura no tamanho e na resolução que as revistas pedem, com prévia. */
export function PublishFigure() {
  const { t } = useT()
  const set = useUi((s) => s.set)
  const toast = useUi((s) => s.toast)
  const [style, setStyle] = useState<FigureStyle>({ tone: 'grey', font: 'sans' })
  const [width, setWidth] = useState<keyof typeof WIDTHS>('two')
  const [dpi, setDpi] = useState(300)
  const [items, setItems] = useState(true)
  const f = useMemo(() => { const x = drawFigure(items); return { ...x, svg: restyle(x.svg, style) } }, [items, style])
  const pixels = Math.round((WIDTHS[width] / 2.54) * dpi)
  const save = async (kind: 'png' | 'svg') => {
    const file = `${f.name} - ${t('figura', 'figure')}.${kind}`
    try {
      if (kind === 'svg') download(file, f.svg, 'image/svg+xml;charset=utf-8')
      else {
        const png = withDpi(new Uint8Array(await (await toPng(f, pixels / f.width)).arrayBuffer()), dpi)
        download(file, new Blob([png as Uint8Array<ArrayBuffer>], { type: 'image/png' }))
      }
      record({ kind: 'file', what: kind, name: file })
      set({ dialog: null })
      toast(t('Figura salva na pasta de downloads.', 'Figure saved to the downloads folder.'), 'ok')
    } catch {
      toast(t('Não foi possível gerar o PNG. Use o SVG.', 'The PNG could not be generated. Use the SVG.'), 'error')
    }
  }
  return (
    <Modal
      wide title={t('Figura para revista', 'Figure for a journal')} lead={t('A maioria das revistas pede 300 dpi e aceita preto e branco. Confira as normas da sua.', 'Most journals ask for 300 dpi and accept black and white. Check the rules of yours.')}
      footer={
        <>
          <button className="button" onClick={() => void save('svg')}>{t('Salvar em SVG', 'Save as SVG')}</button>
          <button className="button primary" onClick={() => void save('png')}>{t('Salvar em PNG', 'Save as PNG')}</button>
        </>
      }
    >
      <div className="options-row">
        <label className="field">{t('Cores', 'Colors')}
          <select value={style.tone} onChange={(e) => setStyle({ ...style, tone: e.target.value as FigureStyle['tone'] })}><option value="grey">{t('Preto e branco', 'Black and white')}</option><option value="color">{t('Coloridas', 'Color')}</option></select>
        </label>
        <label className="field">{t('Letra', 'Font')}
          <select value={style.font} onChange={(e) => setStyle({ ...style, font: e.target.value as FigureStyle['font'] })}><option value="sans">{t('Sem serifa', 'Sans serif')}</option><option value="serif">Times New Roman</option></select>
        </label>
        <label className="field">{t('Largura', 'Width')}
          <select value={width} onChange={(e) => setWidth(e.target.value as typeof width)}><option value="two">{t('Página inteira (17 cm)', 'Full page (17 cm)')}</option><option value="one">{t('Uma coluna (8,5 cm)', 'One column (8.5 cm)')}</option></select>
        </label>
        <label className="field">{t('Resolução', 'Resolution')}
          <select value={dpi} onChange={(e) => setDpi(Number(e.target.value))}><option value={300}>300 dpi</option><option value={600}>600 dpi</option></select>
        </label>
        <label className="check"><input type="checkbox" checked={items} onChange={(e) => setItems(e.target.checked)} />{t('Mostrar os indicadores', 'Show the indicators')}</label>
      </div>
      <img className="figure-preview" alt={t('Prévia da figura', 'Figure preview')} src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(f.svg)}`} />
      <p className="hint">{t(`O PNG sai com ${pixels} pontos de largura.`, `The PNG is ${pixels} pixels wide.`)}{width === 'one' && f.width > 900 ? ` ${t('Nesta largura, as letras podem ficar pequenas: prefira a página inteira ou esconda os indicadores.', 'At this width the letters may be small: prefer the full page or hide the indicators.')}` : ''}</p>
    </Modal>
  )
}
