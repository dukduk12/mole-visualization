import { useT } from '../i18n/language'

export function Footer() {
  const t = useT()
  return (
    <footer className="license-footer">
      <span>© 2026 dukduk12 · Mole Studio</span>
      <a href="/licenses/mole-studio.txt" target="_blank" rel="noopener">{t('MIT License', 'MIT 라이선스')}</a>
      <a href="/open-source" target="_blank" rel="noopener">{t('Open Source Licenses', '오픈소스 라이선스')}</a>
      <a href="https://github.com/dukduk12/mole-visualization" target="_blank" rel="noopener">GitHub ↗</a>
    </footer>
  )
}
