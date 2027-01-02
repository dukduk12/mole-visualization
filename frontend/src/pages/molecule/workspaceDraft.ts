export type WorkspaceMode = 'molecule' | 'reaction'

export const WORKSPACE_DRAFT_KEY = 'mole-studio.workspace-draft'

export interface WorkspaceDraft {
  version: 1
  mode: WorkspaceMode
  ket: string
  moleculeSmiles: string
  smirks: string
  reactionRule?: string
}

export function readWorkspaceDraft(): WorkspaceDraft | null {
  const saved = localStorage.getItem(WORKSPACE_DRAFT_KEY)
  if (saved === null) return null

  const draft: Partial<WorkspaceDraft> | null = JSON.parse(saved)
  if (draft?.version !== 1 || (draft.mode !== 'molecule' && draft.mode !== 'reaction')
    || typeof draft.ket !== 'string' || typeof draft.moleculeSmiles !== 'string'
    || typeof draft.smirks !== 'string'
    || (draft.reactionRule !== undefined && typeof draft.reactionRule !== 'string')) {
    throw new Error('Unsupported workspace draft')
  }
  const drawing = JSON.parse(draft.ket)
  const nodes: unknown = drawing?.root?.nodes
  if (!Array.isArray(nodes) || nodes.some(node => {
    if (!node || typeof node !== 'object') return true
    if (typeof node.$ref === 'string') {
      return !Object.hasOwn(drawing, node.$ref) || typeof drawing[node.$ref]?.type !== 'string'
    }
    return typeof node.type !== 'string'
  })) throw new Error('Invalid KET draft')
  return {
    version: 1, mode: draft.mode, ket: draft.ket, moleculeSmiles: draft.moleculeSmiles,
    smirks: draft.smirks, reactionRule: draft.reactionRule,
  }
}
