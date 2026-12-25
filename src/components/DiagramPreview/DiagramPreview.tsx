import { useEffect, useRef, useState } from 'react'
import { download } from '../../lib/download'
import { MermaidDiagram } from '../MermaidDiagram/MermaidDiagram'
import type { FlowAlignment, FlowOrder, MermaidTheme } from '../../mermaid/config'

export type DiagramPreviewProps = {
  source: string
  title?: string
  theme?: MermaidTheme
  alignment?: FlowAlignment
  order?: FlowOrder
}

function downloadPng(svg: string) {
  const exportSvg = svg.replace(/<br(\s[^>]*)?>/gi, '<br$1 />')
  const parsedSvg = new DOMParser().parseFromString(exportSvg, 'image/svg+xml').documentElement
  const viewBox = parsedSvg.getAttribute('viewBox')?.split(/[ ,]+/).map(Number)
  const width = viewBox?.[2] || Number.parseFloat(parsedSvg.getAttribute('width') || '') || 1200
  const height = viewBox?.[3] || Number.parseFloat(parsedSvg.getAttribute('height') || '') || 800
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(width * 2)
  canvas.height = Math.round(height * 2)
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Canvas is unavailable.')
  const imageUrl = URL.createObjectURL(new Blob([exportSvg], { type: 'image/svg+xml;charset=utf-8' }))
  const image = new Image()
  return new Promise<void>((resolve, reject) => {
    image.onload = () => {
      context.fillStyle = '#ffffff'
      context.fillRect(0, 0, canvas.width, canvas.height)
      context.drawImage(image, 0, 0, canvas.width, canvas.height)
      URL.revokeObjectURL(imageUrl)
      canvas.toBlob((blob) => {
        if (!blob) return reject(new Error('Unable to create the PNG file.'))
        download('diagram.png', blob, 'image/png')
        resolve()
      }, 'image/png')
    }
    image.onerror = () => {
      URL.revokeObjectURL(imageUrl)
      reject(new Error('The browser could not open the SVG for export.'))
    }
    image.src = imageUrl
  })
}

export function DiagramPreview({ source, title, theme = 'neutral', alignment = 'center', order = 'auto' }: DiagramPreviewProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [zoom, setZoom] = useState(1)
  const [svg, setSvg] = useState('')
  const [exportError, setExportError] = useState('')
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'error'>('idle')
  const openButtonRef = useRef<HTMLButtonElement>(null)
  const closeButtonRef = useRef<HTMLButtonElement>(null)
  const copyTimerRef = useRef<number>()

  useEffect(() => () => window.clearTimeout(copyTimerRef.current), [])

  useEffect(() => {
    if (!isOpen) return
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsOpen(false)
    }
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    document.addEventListener('keydown', closeOnEscape)
    closeButtonRef.current?.focus()
    return () => {
      document.body.style.overflow = previousOverflow
      document.removeEventListener('keydown', closeOnEscape)
      openButtonRef.current?.focus()
    }
  }, [isOpen])

  const close = () => setIsOpen(false)
  const copySource = async () => {
    window.clearTimeout(copyTimerRef.current)
    try {
      let copied = false
      if (navigator.clipboard?.writeText) {
        try {
          await navigator.clipboard.writeText(source)
          copied = true
        } catch {
          // Clipboard API may be unavailable on HTTP Confluence instances.
        }
      }
      if (!copied) {
        const textarea = document.createElement('textarea')
        textarea.value = source
        textarea.setAttribute('readonly', '')
        textarea.style.cssText = 'position:fixed;opacity:0'
        document.body.appendChild(textarea)
        textarea.select()
        try {
          copied = document.execCommand('copy')
        } finally {
          textarea.remove()
        }
        if (!copied) throw new Error('Copy failed')
      }
      setCopyStatus('copied')
    } catch {
      setCopyStatus('error')
    }
    copyTimerRef.current = window.setTimeout(() => setCopyStatus('idle'), 2500)
  }
  const exportPng = async () => {
    if (!svg) return
    setExportError('')
    try {
      await downloadPng(svg)
    } catch (reason) {
      setExportError(reason instanceof Error ? reason.message : 'Unable to export PNG.')
    }
  }
  const identity = JSON.stringify([source, theme, alignment, order])

  return <section className="diagram-preview">
    {title && <h2 className="diagram-preview__title">{title}</h2>}
    <button ref={openButtonRef} type="button" className="diagram-preview__canvas diagram-preview__open" data-diagram-canvas aria-label={`Open ${title || 'diagram'} preview`} onClick={() => setIsOpen(true)}>
      <MermaidDiagram key={identity} source={source} theme={theme} alignment={alignment} order={order} className="diagram-preview__svg" />
    </button>
    {isOpen && <div className="diagram-preview__modal" role="dialog" aria-modal="true" aria-label={`${title || 'Diagram'} preview`} onMouseDown={(event) => { if (event.target === event.currentTarget) close() }}>
      <div className="diagram-preview__dialog">
        <header className="diagram-preview__toolbar">
          <div className="diagram-preview__zoom" role="group" aria-label="Zoom controls">
            <button type="button" onClick={() => setZoom((value) => Math.max(.25, value - .25))} aria-label="Zoom out">−</button>
            <output aria-live="polite">{Math.round(zoom * 100)}%</output>
            <button type="button" onClick={() => setZoom((value) => Math.min(4, value + .25))} aria-label="Zoom in">+</button>
          </div>
          <div className="diagram-preview__actions">
            <button type="button" onClick={copySource} aria-live="polite">{copyStatus === 'copied' ? 'Copied!' : copyStatus === 'error' ? 'Copy failed' : 'Copy source'}</button>
            <button type="button" onClick={() => download('diagram.mmd', source, 'text/plain;charset=utf-8')}>Download .mmd</button>
            <button type="button" onClick={exportPng} disabled={!svg}>Download PNG</button>
            <button ref={closeButtonRef} type="button" className="diagram-preview__close" onClick={close} aria-label="Close preview">×</button>
          </div>
        </header>
        <div className="diagram-preview__viewport" data-diagram-canvas>
          <MermaidDiagram key={identity} source={source} theme={theme} alignment={alignment} order={order} zoom={zoom} className="diagram-preview__svg" onSvgChange={setSvg} />
        </div>
        {exportError && <p className="diagram-preview__export-error" role="alert">{exportError}</p>}
      </div>
    </div>}
  </section>
}
