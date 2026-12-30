import { createContext, useContext } from 'react'
import uiKorean from './ui.ko.json'

export type Language = 'ko' | 'en'
export const STORAGE_KEY = 'mole-studio.language'
export const LanguageContext = createContext<{ language: Language; setLanguage: (value: Language) => void }>({ language: 'en', setLanguage: () => {} })

export function useLanguage() { return useContext(LanguageContext) }
export function useT() {
  const { language } = useLanguage()
  return (english: string, korean?: string) => language === 'ko' ? korean ?? (uiKorean as Record<string, string>)[english] ?? english : english
}
