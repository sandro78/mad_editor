import { createRoot } from 'react-dom/client'
import { MermaidDiagram } from '../components/MermaidDiagram/MermaidDiagram'
import { diagramData } from './diagramData'
import './editorPlaceholder.css'

function decodePayload() {
  try {
    const encoded = window.location.hash.slice(1)
    const base64 = encoded.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - encoded.length % 4) % 4)
    const values = new TextDecoder().decode(Uint8Array.from(atob(base64), (char) => char.charCodeAt(0))).split('\0')
    return diagramData(values[0] ?? '', values[1] ?? '', values[2], values[3])
  } catch {
    return diagramData('')
  }
}

const diagram = decodePayload()
const mount = document.querySelector<HTMLElement>('#mad-editor-editor-placeholder')

window.addEventListener('wheel', (event) => {
  if (event.ctrlKey || event.metaKey) return
  event.preventDefault()
  const multiplier = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? 16 : event.deltaMode === WheelEvent.DOM_DELTA_PAGE ? window.innerHeight : 1
  window.top?.postMessage({ type: 'mad-editor:scroll-preview', deltaX: event.deltaX * multiplier, deltaY: event.deltaY * multiplier, x: event.clientX, y: event.clientY }, window.location.origin)
}, { passive: false })

if (mount) {
  createRoot(mount).render(
    <button
      type="button"
      className="mad-editor-editor-placeholder"
      data-diagram-canvas
      aria-label={`Edit ${diagram.title || 'diagram'}`}
      onClick={() => window.top?.postMessage({ type: 'mad-editor:edit-preview' }, window.location.origin)}
    >
      <span className="mad-editor-editor-placeholder__hint">Click to edit diagram</span>
      <MermaidDiagram source={diagram.source} theme="neutral" alignment={diagram.alignment} order={diagram.order} className="mad-editor-editor-placeholder__diagram" />
    </button>,
  )
}
