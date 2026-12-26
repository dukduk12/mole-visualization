import { lazy, Suspense } from 'react'
import { AppErrorBoundary } from './shared/ui/AppErrorBoundary'
import { StatusScreen } from './shared/ui/StatusScreen'
import './index.css'
import './WorkspaceTheme.css'

const MoleculePage = lazy(() => import('./pages/molecule/MoleculePage').then(module => ({ default: module.MoleculePage })))
const ReactionMap = lazy(() => import('./pages/reaction-map/ReactionMap').then(module => ({ default: module.ReactionMap })))

export default function App() {
  const route = window.location.pathname
  const page = route === '/reaction-map' ? <ReactionMap /> : route === '/' ? <MoleculePage /> : <StatusScreen kind="not-found" title="Page not found" message="This address does not match a Mole Studio page." />
  return <AppErrorBoundary><Suspense fallback={<StatusScreen kind="loading" title="Opening workspace" message="Preparing the editor and chemistry tools…" />}>{page}</Suspense></AppErrorBoundary>
}
