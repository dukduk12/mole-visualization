import { useLanguage } from './language'

export function LanguageSwitch() {
  const { language, setLanguage } = useLanguage()
  return <div className="language-switch" role="group" aria-label={language === 'ko' ? '언어 선택' : 'Language'}>
    <button type="button" aria-pressed={language === 'ko'} onClick={() => setLanguage('ko')}>한국어</button>
    <button type="button" aria-pressed={language === 'en'} onClick={() => setLanguage('en')}>EN</button>
  </div>
}
