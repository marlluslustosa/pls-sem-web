import { Upload } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { recordOpen } from '../audit/record.ts'
import { guessMissingCodes, readFile, toTable, type Sheet, type Table } from '../data/import.ts'
import { formatNumber, useT } from '../i18n.ts'
import { uid } from '../model/types.ts'
import { newProject, useProject } from '../state/project.ts'
import { useUi } from '../state/ui.ts'
import { Modal } from '../ui/Modal.tsx'

const parseCodes = (s: string) => s.split(/[;\s]+/).map((v) => Number(v.replace(',', '.'))).filter((v, i, a) => Number.isFinite(v) && a.indexOf(v) === i)

export function Import() {
  const { t, lang } = useT()
  const { project, open, setDataset } = useProject()
  const { set, toast } = useUi()
  const input = useRef<HTMLInputElement>(null)
  const [name, setName] = useState('')
  const [sheets, setSheets] = useState<Sheet[]>([])
  const [table, setTable] = useState<Table | null>(null)
  const [codes, setCodes] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [over, setOver] = useState(false)

  const accept = (tb: Table) => {
    setTable(tb)
    setCodes(guessMissingCodes(tb.columns).join(' '))
  }
  const pick = (all: Sheet[], i: number) => {
    try {
      accept(toTable(all[i].rows, { encoding: 'XLSX', delimiter: '' }))
      setError('')
    } catch {
      setTable(null)
      setError(t('Esta aba está vazia.', 'This sheet is empty.'))
    }
  }
  const load = async (file: File | undefined) => {
    if (!file) return
    setBusy(true)
    setError('')
    setTable(null)
    setSheets([])
    setName(file.name.replace(/\.[^.]+$/, ''))
    try {
      if (/\.(xls|sav|ods)$/i.test(file.name)) throw new Error('format')
      const r = await readFile(file)
      if ('sheets' in r) {
        setSheets(r.sheets)
        pick(r.sheets, 0)
      } else accept(r.table)
    } catch (e) {
      const code = e instanceof Error ? e.message : ''
      setError(
        code === 'format'
          ? t('Este formato não é lido aqui. Salve o arquivo como CSV ou XLSX e tente de novo.', 'This format is not supported. Save the file as CSV or XLSX and try again.')
          : code === 'empty'
            ? t('O arquivo não tem dados.', 'The file has no data.')
            : t('Não foi possível ler o arquivo. Confira se é um CSV ou XLSX válido.', 'The file could not be read. Check that it is a valid CSV or XLSX.'),
      )
    }
    setBusy(false)
  }
  const missing = useMemo(() => parseCodes(codes), [codes])
  const replaced = useMemo(() => {
    if (!table || !project?.dataset) return []
    const names = new Set(table.columns.map((c) => c.name))
    return [...new Set(project.models.flatMap((m) => m.constructs.flatMap((c) => c.items)))].filter((i) => !names.has(i))
  }, [table, project])
  const numeric = table?.columns.filter((c) => c.kind === 'number').length ?? 0

  const confirm = () => {
    if (!table) return
    if (!project) {
      open(newProject(name || t('Meu projeto', 'My project'), t('Modelo 1', 'Model 1')))
      recordOpen('new')
    }
    setDataset({ revision: uid('d'), name, rows: table.rows, columns: table.columns, missingCodes: missing })
    set({ dialog: null, view: 'data' })
    toast(t(`${table.rows} casos e ${table.columns.length} colunas importados.`, `${table.rows} cases and ${table.columns.length} columns imported.`), 'ok')
  }
  const sep: Record<string, string> = { ';': t('ponto e vírgula', 'semicolon'), ',': t('vírgula', 'comma'), '\t': t('tabulação', 'tab'), '|': '|' }
  return (
    <Modal
      wide title={t('Importar dados', 'Import data')}
      lead={t('Arquivo CSV ou XLSX com um caso por linha e um indicador por coluna. Os dados ficam no seu computador.', 'CSV or XLSX file with one case per row and one indicator per column. The data stay on your computer.')}
      footer={
        <>
          <button className="button" onClick={() => set({ dialog: null })}>{t('Cancelar', 'Cancel')}</button>
          <button className="button primary" disabled={!table || !numeric} onClick={confirm}>{t('Importar', 'Import')}</button>
        </>
      }
    >
      <input ref={input} type="file" hidden accept=".csv,.txt,.tsv,.xlsx,.xls,.sav,.ods" onChange={(e) => { void load(e.target.files?.[0]); e.target.value = '' }} data-testid="data-file" />
      <button
        className={`dropzone ${over ? 'is-over' : ''}`} onClick={() => input.current?.click()} disabled={busy}
        onDragOver={(e) => { e.preventDefault(); setOver(true) }} onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); void load(e.dataTransfer.files[0]) }}
      >
        <Upload />
        {busy ? t('Lendo…', 'Reading…') : table ? <><b>{name}</b> {t('Escolher outro arquivo', 'Choose another file')}</> : t('Escolha um arquivo ou solte-o aqui', 'Choose a file or drop it here')}
      </button>
      {error ? <p className="notice error" role="alert">{error}</p> : null}
      {sheets.length > 1 ? (
        <label className="field">{t('Aba da planilha', 'Sheet')}
          <select onChange={(e) => pick(sheets, Number(e.target.value))}>{sheets.map((s, i) => <option key={s.name} value={i}>{s.name}</option>)}</select>
        </label>
      ) : null}
      {table ? (
        <>
          <p>
            <b>{table.rows}</b> {t('casos', 'cases')}, <b>{table.columns.length}</b> {t('colunas', 'columns')} ({numeric} {t('numéricas', 'numeric')}).{' '}
            {table.delimiter ? t(`Separador: ${sep[table.delimiter] ?? table.delimiter}. Codificação: ${table.encoding}.`, `Delimiter: ${sep[table.delimiter] ?? table.delimiter}. Encoding: ${table.encoding}.`) : null}
            {table.decimalComma ? ` ${t('Vírgula decimal reconhecida.', 'Decimal comma recognized.')}` : null}
          </p>
          {table.generatedHeader ? <p className="notice warning">{t('A primeira linha tem só números, então as colunas foram chamadas de V1, V2… Se havia cabeçalho, confira o arquivo.', 'The first row contains only numbers, so columns were named V1, V2… If there was a header, check the file.')}</p> : null}
          {table.renamed.length ? <p className="notice warning">{t(`Colunas repetidas renomeadas: ${table.renamed.join(', ')}.`, `Repeated columns renamed: ${table.renamed.join(', ')}.`)}</p> : null}
          {replaced.length ? <p className="notice warning">{t(`Estes indicadores do modelo não estão no arquivo novo: ${replaced.join(', ')}.`, `These model indicators are not in the new file: ${replaced.join(', ')}.`)}</p> : null}
          <label className="field">{t('Códigos de valor ausente', 'Missing value codes')}
            <input value={codes} onChange={(e) => setCodes(e.target.value)} placeholder="-99" />
            <span className="hint">{t('Números que significam “sem resposta”, separados por espaço. Células vazias já contam como ausentes.', 'Numbers that mean “no answer”, separated by spaces. Empty cells already count as missing.')}</span>
          </label>
          <div className="table-scroll short">
            <table className="data compact">
              <thead><tr>{table.columns.map((c) => <th key={c.name}>{c.name}</th>)}</tr></thead>
              <tbody>
                {Array.from({ length: Math.min(6, table.rows) }, (_, r) => (
                  <tr key={r}>
                    {table.columns.map((c) => {
                      const v = c.values[r]
                      return (
                        <td key={c.name} className={v === null || (typeof v === 'number' && missing.includes(v)) ? 'is-missing' : ''}>
                          {v === null ? '' : typeof v === 'number' ? formatNumber(v, lang, Number.isInteger(v) ? 0 : 2) : v}
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : null}
    </Modal>
  )
}
