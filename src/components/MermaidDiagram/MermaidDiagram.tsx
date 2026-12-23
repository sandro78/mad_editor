import { useEffect, useRef, useState } from 'react'
import { renderMermaid, type MermaidTheme, type FlowAlignment, type FlowOrder } from '../../mermaid/config'

type MermaidDiagramProps = {
  source: string
  theme: MermaidTheme
  className?: string
  onSvgChange?: (svg: string) => void
  zoom?: number
  zoomMode?: 'fit' | 'fill'
  alignment?: FlowAlignment
  order?: FlowOrder
}

type DiagramSize = { width: number; height: number }

// Mermaid renders through temporary nodes attached to document.body and uses
// the supplied id to find and remove them.  A render counter local to a React
// component is therefore insufficient when a Confluence page has several
// macros: every instance would otherwise begin with `mermaid-diagram-1`.
let nextDiagramInstanceId = 0

export function MermaidDiagram({ source, theme, className, onSvgChange, zoom = 1, zoomMode = 'fit', alignment = 'center', order = 'auto' }: MermaidDiagramProps) {
  const [svg, setSvg] = useState('')
  const [error, setError] = useState('')
  const [isRendering, setIsRendering] = useState(true)
  const [size, setSize] = useState<DiagramSize>()
  const containerRef = useRef<HTMLDivElement>(null)
  const renderSequence = useRef(0)
  const [instanceId] = useState(() => ++nextDiagramInstanceId)

  useEffect(() => {
    const id = ++renderSequence.current
    const timeout = window.setTimeout(async () => {
      setIsRendering(true)
      try {
        const result = await renderMermaid(`mermaid-diagram-${instanceId}-${id}`, source, theme, alignment, order)
        if (id !== renderSequence.current) return
        setSvg(result.svg)
        onSvgChange?.(result.svg)
        setError('')
      } catch (reason) {
        if (id !== renderSequence.current) return
        console.error('Unable to render Mermaid diagram:', reason)
        const message = reason instanceof Error ? reason.message.replace(/^Error: /, '') : 'Unable to render this diagram.'
        setError(message)
        onSvgChange?.('')
      } finally {
        if (id === renderSequence.current) setIsRendering(false)
      }
    }, 380)
    return () => window.clearTimeout(timeout)
  }, [source, theme, onSvgChange, alignment, order])

  useEffect(() => {
    const diagram = containerRef.current
    const canvas = diagram?.closest<HTMLElement>('[data-diagram-canvas]')
    if (!diagram || !canvas || !svg) return

    const updateSize = () => {
      const renderedSvg = diagram.querySelector<SVGSVGElement>('svg')
      if (!renderedSvg) return
      const viewBox = renderedSvg.getAttribute('viewBox')?.trim().split(/[ ,]+/).map(Number)
      const intrinsicWidth = viewBox?.[2] || Number.parseFloat(renderedSvg.getAttribute('width') || '')
      const intrinsicHeight = viewBox?.[3] || Number.parseFloat(renderedSvg.getAttribute('height') || '')
      const bounds = canvas.getBoundingClientRect()
      if (!intrinsicWidth || !intrinsicHeight || !bounds.width || !bounds.height) return

      const padding = 72
      const availableWidth = Math.max(0.1, (bounds.width - padding) / intrinsicWidth)
      const availableHeight = Math.max(0.1, (bounds.height - padding) / intrinsicHeight)
      const fitScale = (zoomMode === 'fill' ? Math.max(availableWidth, availableHeight) : Math.min(availableWidth, availableHeight)) * zoom
      const nextSize = { width: intrinsicWidth * fitScale, height: intrinsicHeight * fitScale }
      setSize((current) => current && Math.abs(current.width - nextSize.width) < 1 && Math.abs(current.height - nextSize.height) < 1 ? current : nextSize)
    }

    const frame = window.requestAnimationFrame(updateSize)
    const observer = new ResizeObserver(updateSize)
    observer.observe(canvas)
    return () => {
      window.cancelAnimationFrame(frame)
      observer.disconnect()
    }
  }, [svg, zoom, zoomMode])

  if (error) return <div className="error-state"><div className="error-icon">!</div><h3>Unable to render diagram</h3><p>{error}</p></div>

  return <>
    {isRendering && <div className="rendering">Updating diagram…</div>}
    <div
      ref={containerRef}
      className={className}
      style={size ? { width: `${size.width}px`, height: `${size.height}px` } : undefined}
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  </>
}
