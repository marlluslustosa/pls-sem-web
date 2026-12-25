import type { T } from '../i18n.ts'

/** O nome segue a ordem de cada idioma. */
export const toolName = (t: T) => t('PLS-SEM Web', 'Web PLS-SEM')

/** Como a ferramenta aparece nas citações. Mudou o endereço, muda só aqui. */
export const TOOL = {
  version: '2.0',
  year: 2026,
  author: 'LUSTOSA, Marllus',
  call: 'Lustosa',
  url: 'https://github.com/marlluslustosa/pls-sem-web',
}
