import { lazy, Suspense } from 'react'
import './index.css'
import './WorkspaceTheme.css'

const MoleculePage = lazy(() => import('./pages/molecule/MoleculePage').then(module => ({ default: module.MoleculePage })))
const ReactionMap = lazy(() => import('./pages/reaction-map/ReactionMap').then(module => ({ default: module.ReactionMap })))

export default function App() {
  return <Suspense fallback={<div className="page" role="status">Loading workspace…</div>}>
    {window.location.pathname === '/reaction-map' ? <ReactionMap /> : <MoleculePage />}
  </Suspense>
}
