import { useLanguage } from '../../shared/i18n/language'
import englishText from './reactionMapText.en.json'

export function useReactionMapText() {
  const { language } = useLanguage()
  return (korean: string) => language === 'en' ? (englishText as Record<string, string>)[korean] ?? korean : korean
}
