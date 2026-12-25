import { Upload } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { recordOpen } from '../audit/record.ts'
import { guessMissingCodes, readFile, toTable, type Sheet, type Table } from '../data/import.ts'
import { casesFrom, readMatrix } from '../data/matrix.ts'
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
  const [cases, setCases] = useState('')
  const [kind, setKind] = useState<'correlation' | 'covariance'>('correlation')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [over, setOver] = useState(false)

  const accept = (tb: Table, known: number[] = []) => {
    setTable(tb)
    setCases(String(readMatrix(tb)?.n ?? ''))
    setCodes([...new Set([...known, ...guessMissingCodes(tb.columns)])].join(' '))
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
      const r = await readFile(file)
      if ('sheets' in r) {
        setSheets(r.sheets)
        pick(r.sheets, 0)
      } else accept(r.table, r.codes)
    } catch (e) {
      const code = e instanceof Error ? e.message : ''
      setError(
        code === 'format'
          ? t('Esta versão do formato não é lida aqui. Salve o arquivo como CSV ou XLSX e tente de novo.', 'This version of the format is not supported. Save the file as CSV or XLSX and try again.')
          : code === 'password' ? t('O arquivo tem senha. Abra-o no Excel, retire a senha e tente de novo.', 'The file has a password. Open it in Excel, remove the password and try again.')
          : code === 'empty'
            ? t('O arquivo não tem dados.', 'The file has no data.')
            : t('Não foi possível ler o arquivo. Se ele abre no programa de origem, salve como CSV ou XLSX e tente de novo.', 'The file could not be read. If it opens in the original program, save it as CSV or XLSX and try again.'),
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
  const matrix = useMemo(() => (table ? readMatrix(table, kind) : null), [table, kind])
  const size = Number(cases)
  const enough = !matrix || (!matrix.impossible && Number.isInteger(size) && size > matrix.names.length && size <= 20000)
  const numeric = table?.columns.filter((c) => c.kind === 'number').length ?? 0

  const confirm = () => {
    if (!table) return
    if (!project) {
      open(newProject(name || t('Meu projeto', 'My project'), t('Modelo 1', 'Model 1')))
      recordOpen('new')
    }
    setDataset(matrix ? { revision: uid('d'), name, rows: size, columns: casesFrom(matrix, size), missingCodes: [], matrix: true } : { revision: uid('d'), name, rows: table.rows, columns: table.columns, missingCodes: missing })
    set({ dialog: null, view: 'data' })
    toast(matrix ? t(`Matriz de ${matrix.names.length} variáveis importada.`, `Matrix of ${matrix.names.length} variables imported.`) : t(`${table.rows} casos e ${table.columns.length} colunas importados.`, `${table.rows} cases and ${table.columns.length} columns imported.`), 'ok')
  }
  const sep: Record<string, string> = { ';': t('ponto e vírgula', 'semicolon'), ',': t('vírgula', 'comma'), '\t': t('tabulação', 'tab'), '|': '|' }
  return (
    <Modal
      wide title={t('Importar dados', 'Import data')}
      lead={t('Arquivo do Excel, LibreOffice, SPSS, Stata ou CSV, com um caso por linha e um indicador por coluna. Os dados ficam no seu computador.', 'Excel, LibreOffice, SPSS, Stata or CSV file, with one case per row and one indicator per column. The data stay on your computer.')}
      footer={
        <>
          <button className="button" onClick={() => set({ dialog: null })}>{t('Cancelar', 'Cancel')}</button>
          <button className="button primary" disabled={!table || !numeric || !enough} onClick={confirm}>{t('Importar', 'Import')}</button>
        </>
      }
    >
      <input ref={input} type="file" hidden accept=".csv,.txt,.tsv,.xlsx,.xls,.ods,.sav,.zsav,.dta" onChange={(e) => { void load(e.target.files?.[0]); e.target.value = '' }} data-testid="data-file" />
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
          {matrix ? null : <p>
            <b>{table.rows}</b> {t('casos', 'cases')}, <b>{table.columns.length}</b> {t('colunas', 'columns')} ({numeric} {t('numéricas', 'numeric')}).{' '}
            {table.delimiter ? t(`Separador: ${sep[table.delimiter] ?? table.delimiter}. Codificação: ${table.encoding}.`, `Delimiter: ${sep[table.delimiter] ?? table.delimiter}. Encoding: ${table.encoding}.`) : null}
            {table.decimalComma ? ` ${t('Vírgula decimal reconhecida.', 'Decimal comma recognized.')}` : null}
          </p>}
          {table.generatedHeader ? <p className="notice warning">{t('A primeira linha tem só números, então as colunas foram chamadas de V1, V2… Se havia cabeçalho, confira o arquivo.', 'The first row contains only numbers, so columns were named V1, V2… If there was a header, check the file.')}</p> : null}
          {table.renamed.length ? <p className="notice warning">{t(`Colunas repetidas renomeadas: ${table.renamed.join(', ')}.`, `Repeated columns renamed: ${table.renamed.join(', ')}.`)}</p> : null}
          {replaced.length ? <p className="notice warning">{t(`Estes indicadores do modelo não estão no arquivo novo: ${replaced.join(', ')}.`, `These model indicators are not in the new file: ${replaced.join(', ')}.`)}</p> : null}
          {matrix ? (
            <>
              <p className={`notice ${matrix.impossible ? 'error' : ''}`} role={matrix.impossible ? 'alert' : undefined}>
                {matrix.impossible
                  ? t('Esta matriz não pode ser usada: algumas correlações não combinam entre si, ou uma variável é a soma de outras. Confira se os valores foram digitados com casas decimais suficientes.', 'This matrix cannot be used: some correlations do not match each other, or a variable is the sum of others. Check whether the values were typed with enough decimals.')
                  : t(`Isto é uma matriz de ${matrix.kind === 'correlation' ? 'correlações' : 'covariâncias'} de ${matrix.names.length} variáveis, e não uma lista de casos. A ferramenta vai criar casos fictícios que reproduzem exatamente essa matriz.`, `This is a ${matrix.kind} matrix of ${matrix.names.length} variables, not a list of cases. The tool will create fictitious cases that reproduce that matrix exactly.`)}
              </p>
              {matrix.unsure ? (
                <label className="field">{t('O que há na diagonal?', 'What is on the diagonal?')}
                  <select value={kind} onChange={(e) => setKind(e.target.value as typeof kind)}>
                    <option value="correlation">{t('Raiz da AVE ou alfa: a tabela é de correlações', 'Square root of AVE or alpha: it is a correlation table')}</option>
                    <option value="covariance">{t('Variâncias: a tabela é de covariâncias', 'Variances: it is a covariance table')}</option>
                  </select>
                  <span className="hint">{t('Artigos costumam pôr a raiz da AVE na diagonal das correlações (critério de Fornell-Larcker).', 'Articles usually put the square root of AVE on the diagonal of the correlations (Fornell-Larcker criterion).')}</span>
                </label>
              ) : null}
              {matrix.upper ? <p className="notice">{t('Os números acima da diagonal são diferentes dos de baixo, como quando o artigo traz ali o HTMT. A ferramenta usa os de baixo.', 'The numbers above the diagonal differ from those below, as when the article shows HTMT there. The tool uses the ones below.')}</p> : null}
              <label className="field">{t('Quantos casos tinha o estudo?', 'How many cases did the study have?')}
                <input type="number" min={matrix.names.length + 1} max={20000} value={cases} onChange={(e) => setCases(e.target.value)} />
                <span className="hint">{t(`Está no artigo, como n ou amostra. Precisa passar de ${matrix.names.length}.`, `It is in the article, as n or sample. It must be above ${matrix.names.length}.`)}</span>
              </label>
            </>
          ) : <label className="field">{t('Códigos de valor ausente', 'Missing value codes')}
            <input value={codes} onChange={(e) => setCodes(e.target.value)} placeholder="-99" />
            <span className="hint">{t('Números que significam “sem resposta”, separados por espaço. Células vazias já contam como ausentes.', 'Numbers that mean “no answer”, separated by spaces. Empty cells already count as missing.')}</span>
          </label>}
          <div className="table-scroll short">
            <table className="data compact">
              <thead><tr>{table.columns.map((c) => <th key={c.name}>{c.name}</th>)}</tr></thead>
              <tbody>
                {Array.from({ length: Math.min(6, table.rows) }, (_, r) => (
                  <tr key={r}>
                    {table.columns.map((c) => {
                      const v = c.values[r]
                      return (
                        <td key={c.name} className={!matrix && (v === null || (typeof v === 'number' && missing.includes(v))) ? 'is-missing' : ''}>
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
