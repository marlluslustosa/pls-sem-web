import { create } from 'zustand'
import { toolName } from './document/tool.ts'

export type Lang = 'pt' | 'en'
/** Texto nos dois idiomas. Usado em conteúdo declarado fora de componentes. */
export interface Text {
  pt: string
  en: string
}
/** Escolhe o texto no idioma atual: `t('Dados', 'Data')`. */
export type T = (pt: string, en: string) => string

const saved = typeof localStorage === 'undefined' ? null : localStorage.getItem('plsweb.lang')
const browser = typeof navigator === 'undefined' ? 'pt' : navigator.language

export const useLangStore = create<{ lang: Lang; setLang: (l: Lang) => void }>((set) => ({
  lang: saved === 'pt' || saved === 'en' ? saved : browser.toLowerCase().startsWith('pt') ? 'pt' : 'en',
  setLang: (lang) => {
    localStorage.setItem('plsweb.lang', lang)
    set({ lang })
    labelPage()
  },
}))

/** Idioma e título da página, para a aba do navegador e o leitor de tela. */
export function labelPage() {
  const { lang } = useLangStore.getState()
  document.documentElement.lang = lang === 'pt' ? 'pt-BR' : 'en'
  document.title = toolName(translator(lang))
}

const translators: Record<Lang, T> = { pt: (pt) => pt, en: (_, en) => en }
/** Mesma função a cada chamada, para poder entrar em dependências de memo. */
export const translator = (lang: Lang): T => translators[lang]

export function useT(): { t: T; lang: Lang; x: (v: Text) => string } {
  const lang = useLangStore((s) => s.lang)
  return { t: translator(lang), lang, x: (v) => v[lang] }
}

/** Número com casas fixas no idioma da interface; travessão para o que não existe. */
export function formatNumber(v: number | null | undefined, lang: Lang, digits = 3): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return '–'
  const s = v.toFixed(digits)
  const zero = Number(s) === 0 ? s.replace('-', '') : s
  return (lang === 'pt' ? zero.replace('.', ',') : zero).replace('-', '−')
}

export function formatP(p: number | null | undefined, lang: Lang): string {
  if (p === null || p === undefined) return '–'
  if (p < 0.001) return lang === 'pt' ? '< 0,001' : '< 0.001'
  return formatNumber(p, lang)
}
