import { useEffect, useState, type ReactNode } from 'react'
import { LanguageContext, STORAGE_KEY, type Language } from './language'

function initialLanguage(): Language {
  try { return localStorage.getItem(STORAGE_KEY) === 'ko' ? 'ko' : 'en' } catch { return 'en' }
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState<Language>(initialLanguage)
  useEffect(() => { document.documentElement.lang = language; try { localStorage.setItem(STORAGE_KEY, language) } catch { /* storage may be unavailable */ } }, [language])
  return <LanguageContext.Provider value={{ language, setLanguage }}>{children}</LanguageContext.Provider>
}
