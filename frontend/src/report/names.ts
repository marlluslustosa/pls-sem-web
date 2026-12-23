import type { EngineId } from '../engines/types.ts'
import type { T } from '../i18n.ts'

export function engineLabel(e: EngineId, t: T): string {
  return e === 'core' ? t('Navegador (núcleo rápido)', 'Browser (fast core)')
    : e === 'webr' ? t('Navegador (R com seminr)', 'Browser (R with seminr)')
    : t('R local (seminr)', 'Local R (seminr)')
}
