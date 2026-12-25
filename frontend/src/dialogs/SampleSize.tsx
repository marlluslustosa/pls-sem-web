import { useState } from 'react'
import { detectable, requiredSample, sampleFor, type Design } from '../core/power.ts'
import { formatNumber, useT } from '../i18n.ts'
import { screenCite } from '../report/references.ts'
import { useProject } from '../state/project.ts'
import { Modal } from '../ui/Modal.tsx'

/** Calcula ao digitar: não há o que iniciar nem o que guardar. */
export function SampleSize() {
  const { t, lang } = useT()
  const rows = useProject((s) => s.project?.dataset?.rows)
  const [design, setDesign] = useState<'model' | Design>('model')
  const [beta, setBeta] = useState(0.2)
  const [size, setSize] = useState<'small' | 'medium' | 'large'>('medium')
  const [k, setK] = useState(3)
  const [power, setPower] = useState(80)
  const [alpha, setAlpha] = useState(5)
  const plain = design === 'model'
  // Cortes de Cohen (1988): d, d das diferenças, f, r e f².
  const effects: Record<Design, [number, number, number, string]> = {
    two: [0.2, 0.5, 0.8, 'd'], paired: [0.2, 0.5, 0.8, 'd'], groups: [0.1, 0.25, 0.4, 'f'], correlation: [0.1, 0.3, 0.5, 'r'], regression: [0.02, 0.15, 0.35, 'f²'],
  }
  const at = { small: 0, medium: 1, large: 2 }[size]
  const effect = plain ? 0 : (effects[design][at] as number)
  const many = design === 'groups' || design === 'regression'
  const ok = plain ? beta >= 0.05 && beta <= 0.9 : !many || (k >= (design === 'groups' ? 2 : 1) && k <= 30)
  const need = plain && ok ? requiredSample(beta, alpha / 100, power / 100) : null
  const each = !plain && ok ? sampleFor(design, effect, many ? Math.round(k) : 2, alpha / 100, power / 100) : null
  const perGroup = design === 'two' || design === 'groups'
  const total = need?.inverse ?? (each === null ? null : perGroup ? each * (design === 'two' ? 2 : Math.round(k)) : each)
  return (
    <Modal title={t('Tamanho da amostra', 'Sample size')} lead={t('Quantos respondentes são necessários para perceber um efeito? Quanto menor o efeito, mais gente é preciso.', 'How many respondents are needed to detect an effect? The smaller the effect, the more people are needed.')}>
      <div className="fields">
        <label className="field">{t('O que você vai testar', 'What you are going to test')}
          <select value={design} onChange={(e) => setDesign(e.target.value as 'model')}>
            <option value="model">{t('Os caminhos de um modelo PLS', 'The paths of a PLS model')}</option>
            <option value="two">{t('A diferença entre dois grupos', 'The difference between two groups')}</option>
            <option value="paired">{t('Antes e depois, nas mesmas pessoas', 'Before and after, in the same people')}</option>
            <option value="groups">{t('A diferença entre três grupos ou mais', 'The difference between three or more groups')}</option>
            <option value="correlation">{t('Uma correlação', 'A correlation')}</option>
            <option value="regression">{t('Uma regressão', 'A regression')}</option>
          </select>
        </label>
        {plain ? (
          <label className="field">{t('Menor caminho que importa para você', 'Smallest path that matters to you')}
            <input type="number" value={beta} min={0.05} max={0.9} step={0.05} onChange={(e) => setBeta(Number(e.target.value))} />
            <span className="hint">{t('Use o menor coeficiente que estudos parecidos encontraram. Sem referência, 0,20 é um ponto de partida.', 'Use the smallest coefficient found by similar studies. With no reference, 0.20 is a starting point.')}</span>
          </label>
        ) : (
          <>
            {many ? <label className="field">{design === 'groups' ? t('Quantos grupos', 'How many groups') : t('Quantas variáveis explicam', 'How many variables explain')}<input type="number" value={k} min={design === 'groups' ? 2 : 1} max={30} onChange={(e) => setK(Number(e.target.value))} /></label> : null}
            <label className="field">{t('Efeito que você espera', 'Effect you expect')}
              <select value={size} onChange={(e) => setSize(e.target.value as 'medium')}>
                {([['small', t('Pequeno', 'Small')], ['medium', t('Médio', 'Medium')], ['large', t('Grande', 'Large')]] as const).map(([id, name], i) => <option key={id} value={id}>{`${name} (${effects[design][3]} = ${formatNumber(effects[design][i] as number, lang, 2)})`}</option>)}
              </select>
              <span className="hint">{t('Na dúvida, escolha pequeno: a amostra serve para os três.', 'When in doubt, choose small: the sample serves all three.')}</span>
            </label>
          </>
        )}
        <p className="sample-size" role="status">
          {total !== null ? <><b>{formatNumber(total, lang, 0)}</b> {design === 'paired' ? t('pessoas, medidas duas vezes', 'people, measured twice') : t('respondentes', 'respondents')}{perGroup ? t(`, ${each} em cada grupo`, `, ${each} in each group`) : ''}</> : plain ? t('Digite um valor entre 0,05 e 0,90.', 'Enter a value between 0.05 and 0.90.') : t('Confira o número digitado.', 'Check the number entered.')}
        </p>
        {rows && plain ? <p>{t(`Seus dados têm ${rows} casos: percebem caminhos a partir de ${formatNumber(detectable(rows, alpha / 100, power / 100), lang, 2)}.`, `Your data have ${rows} cases: they detect paths from ${formatNumber(detectable(rows, alpha / 100, power / 100), lang, 2)} up.`)}</p> : null}
        <details className="more"><summary>{t('Mais opções', 'More options')}</summary>
          <label className="field">{t('Poder', 'Power')}
            <select value={power} onChange={(e) => setPower(Number(e.target.value))}>{[80, 90, 95].map((v) => <option key={v} value={v}>{v}%</option>)}</select>
            <span className="hint">{t('Chance de perceber o efeito, se ele existir. O usual é 80%.', 'Chance of detecting the effect, if it exists. 80% is usual.')}</span>
          </label>
          <label className="field">{plain ? t('Nível de significância (unicaudal)', 'Significance level (one-tailed)') : t('Nível de significância', 'Significance level')}
            <select value={alpha} onChange={(e) => setAlpha(Number(e.target.value))}>{[1, 5, 10].map((v) => <option key={v} value={v}>{v}%</option>)}</select>
          </label>
          {need?.gamma ? <p className="hint">{t(`Pelo método gama-exponencial, menos conservador, bastam ${need.gamma}.`, `By the gamma-exponential method, less conservative, ${need.gamma} are enough.`)}</p> : null}
        </details>
        <p className="hint">{plain ? <>{t('Método da raiz quadrada inversa', 'Inverse square root method')}, {screenCite('kock2018')}.</> : <>{t('Tamanhos de efeito de', 'Effect sizes from')} {screenCite('cohen1988')}; {t('teste bilateral', 'two-tailed test')}.</>} {t('Some uma folga para respostas incompletas.', 'Add some slack for incomplete answers.')}</p>
      </div>
    </Modal>
  )
}
