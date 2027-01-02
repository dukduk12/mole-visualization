import { useCallback, useEffect, useEffectEvent, useRef } from 'react'
import type { KetcherInstance } from '../../features/molecule-editor/ui/MoleculeEditor'
import { WORKSPACE_DRAFT_KEY, type WorkspaceDraft } from './workspaceDraft'

export function useDraftAutosave(
  editor: KetcherInstance | null,
  capture: () => WorkspaceDraft,
  onSaved: () => void,
  onFailure: () => void,
  mode: WorkspaceDraft['mode'],
  smirks: string,
) {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const dirty = useRef(false)
  const previouslyReadyEditor = useRef<KetcherInstance | null>(null)

  const flush = useEffectEvent(() => {
    if (timer.current !== null) clearTimeout(timer.current)
    timer.current = null
    if (!dirty.current) return
    try {
      localStorage.setItem(WORKSPACE_DRAFT_KEY, JSON.stringify(capture()))
      dirty.current = false
      onSaved()
    } catch {
      onFailure()
    }
  })

  const schedule = useEffectEvent(() => {
    dirty.current = true
    if (timer.current !== null) clearTimeout(timer.current)
    timer.current = setTimeout(flush, 300)
  })

  useEffect(() => {
    if (editor && previouslyReadyEditor.current === editor) schedule()
    previouslyReadyEditor.current = editor
  }, [editor, mode, smirks])

  useEffect(() => {
    if (!editor) return
    const onChange = () => schedule()
    const onPageHide = () => flush()
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') flush()
    }
    const subscription = editor.editor.subscribe('change', onChange)
    window.addEventListener('pagehide', onPageHide)
    document.addEventListener('visibilitychange', onVisibilityChange)
    return () => {
      editor.editor.unsubscribe('change', subscription)
      window.removeEventListener('pagehide', onPageHide)
      document.removeEventListener('visibilitychange', onVisibilityChange)
      flush()
    }
  }, [editor])

  return useCallback(() => {
    localStorage.removeItem(WORKSPACE_DRAFT_KEY)
    dirty.current = false
    if (timer.current !== null) clearTimeout(timer.current)
    timer.current = null
  }, [])
}
