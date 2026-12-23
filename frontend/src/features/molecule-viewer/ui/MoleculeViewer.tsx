import { useEffect, useRef } from 'react'

export function MoleculeViewer({ molBlock }: { molBlock: string }) {
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const container = containerRef.current
    if (!container || !molBlock) return

    let disposed = false
    let cleanup = () => {}

    void import('3dmol').then(($3Dmol) => {
      if (disposed) return

      const viewer = $3Dmol.createViewer(container, { backgroundColor: 'white' })
      viewer.addModel(molBlock, 'mol')
      viewer.setStyle({}, { stick: { radius: 0.14 }, sphere: { scale: 0.27 } })
      viewer.zoomTo()
      viewer.resize()
      viewer.render()

      const resizeObserver = new ResizeObserver(() => {
        viewer.resize()
        viewer.render()
      })
      resizeObserver.observe(container)

      cleanup = () => {
        resizeObserver.disconnect()
        viewer.clear()
        container.replaceChildren()
      }
    })

    return () => {
      disposed = true
      cleanup()
    }
  }, [molBlock])

  return <div ref={containerRef} className="viewer" aria-label="3D 분자 보기" />
}
