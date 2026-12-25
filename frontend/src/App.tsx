import { MoleculePage } from './pages/molecule/MoleculePage'
import { ReactionMap } from './pages/molecule/ReactionMap'
import './index.css'
import './WorkspaceTheme.css'
export default function App() { return window.location.pathname === '/reaction-map' ? <ReactionMap /> : <MoleculePage /> }
