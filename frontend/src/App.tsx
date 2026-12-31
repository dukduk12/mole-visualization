import { lazy, Suspense } from 'react'
import { AppErrorBoundary } from './shared/ui/AppErrorBoundary'
import { Footer } from './shared/ui/Footer'
import { StatusScreen } from './shared/ui/StatusScreen'
import { LanguageProvider } from './shared/i18n/LanguageProvider'
import { useT } from './shared/i18n/language'
import './shared/i18n/LanguageSwitch.css'
import './index.css'
import './WorkspaceTheme.css'

const MoleculePage = lazy(() => import('./pages/molecule/MoleculePage').then(module => ({ default: module.MoleculePage })))
const ReactionMap = lazy(() => import('./pages/reaction-map/ReactionMap').then(module => ({ default: module.ReactionMap })))
const LicensesPage = lazy(() => import('./pages/licenses/LicensesPage'))

export default function App() {
  return <LanguageProvider><AppContent /></LanguageProvider>
}

function AppContent() {
  const t = useT()
  const route = window.location.pathname
  const pages: Record<string, React.ReactNode> = {
    '/': <MoleculePage />,
    '/reaction-map': <ReactionMap />,
    '/open-source': <LicensesPage />,
  }

  return (
    <>
      <AppErrorBoundary>
        <Suspense fallback={<StatusScreen kind="loading" title={t('Opening workspace','작업 공간 여는 중')} message={t('Preparing the editor and chemistry tools…','편집기와 화학 도구를 준비하고 있습니다…')} />}>
          {pages[route] ?? <StatusScreen kind="not-found" title={t('Page not found','페이지를 찾을 수 없습니다')} message={t('This address does not match a Mole Studio page.','Mole Studio에 없는 주소입니다.')} />}
        </Suspense>
      </AppErrorBoundary>
      <Footer />
    </>
  )
}
