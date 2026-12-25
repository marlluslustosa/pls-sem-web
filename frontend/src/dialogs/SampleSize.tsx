import { useState } from 'react'
import { detectable, requiredSample } from '../core/power.ts'
import { formatNumber, useT } from '../i18n.ts'
import { screenCite } from '../report/references.ts'
import { useProject } from '../state/project.ts'
import { Modal } from '../ui/Modal.tsx'

/** Calcula ao digitar: não há o que iniciar nem o que guardar. */
export function SampleSize() {
  const { t, lang } = useT()
  const rows = useProject((s) => s.project?.dataset?.rows)
  const [beta, setBeta] = useState(0.2)
  const [power, setPower] = useState(80)
  const [alpha, setAlpha] = useState(5)
  const ok = beta >= 0.05 && beta <= 0.9
  const need = ok ? requiredSample(beta, alpha / 100, power / 100) : null
  return (
    <Modal title={t('Tamanho da amostra', 'Sample size')} lead={t('Quantos respondentes são necessários para perceber um efeito? Quanto menor o efeito, mais gente é preciso.', 'How many respondents are needed to detect an effect? The smaller the effect, the more people are needed.')}>
      <div className="fields">
        <label className="field">{t('Menor caminho que importa para você', 'Smallest path that matters to you')}
          <input type="number" value={beta} min={0.05} max={0.9} step={0.05} onChange={(e) => setBeta(Number(e.target.value))} />
          <span className="hint">{t('Use o menor coeficiente que estudos parecidos encontraram. Sem referência, 0,20 é um ponto de partida.', 'Use the smallest coefficient found by similar studies. With no reference, 0.20 is a starting point.')}</span>
        </label>
        <p className="sample-size" role="status">
          {need ? <><b>{formatNumber(need.inverse, lang, 0)}</b> {t('respondentes', 'respondents')}</> : t('Digite um valor entre 0,05 e 0,90.', 'Enter a value between 0.05 and 0.90.')}
        </p>
        {rows ? <p>{t(`Seus dados têm ${rows} casos: percebem caminhos a partir de ${formatNumber(detectable(rows, alpha / 100, power / 100), lang, 2)}.`, `Your data have ${rows} cases: they detect paths from ${formatNumber(detectable(rows, alpha / 100, power / 100), lang, 2)} up.`)}</p> : null}
        <details className="more"><summary>{t('Mais opções', 'More options')}</summary>
          <label className="field">{t('Poder', 'Power')}
            <select value={power} onChange={(e) => setPower(Number(e.target.value))}>{[80, 90, 95].map((v) => <option key={v} value={v}>{v}%</option>)}</select>
            <span className="hint">{t('Chance de perceber o efeito, se ele existir. O usual é 80%.', 'Chance of detecting the effect, if it exists. 80% is usual.')}</span>
          </label>
          <label className="field">{t('Nível de significância (unicaudal)', 'Significance level (one-tailed)')}
            <select value={alpha} onChange={(e) => setAlpha(Number(e.target.value))}>{[1, 5, 10].map((v) => <option key={v} value={v}>{v}%</option>)}</select>
          </label>
          {need?.gamma ? <p className="hint">{t(`Pelo método gama-exponencial, menos conservador, bastam ${need.gamma}.`, `By the gamma-exponential method, less conservative, ${need.gamma} are enough.`)}</p> : null}
        </details>
        <p className="hint">{t('Método da raiz quadrada inversa', 'Inverse square root method')}, {screenCite('kock2018')}. {t('Some uma folga para respostas incompletas.', 'Add some slack for incomplete answers.')}</p>
      </div>
    </Modal>
  )
}
