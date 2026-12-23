import { createRoot } from 'react-dom/client'
import App from '../App'
import type { ConfluenceDiagramData } from './diagramData'
import '../styles.css'

export type MadEditorConfluenceApi = {
  open: (options: { diagram: ConfluenceDiagramData; onSave: (diagram: ConfluenceDiagramData) => void }) => void
}

declare global {
  interface Window { MadEditorConfluence?: MadEditorConfluenceApi }
}

window.MadEditorConfluence = {
  open({ diagram, onSave }) {
    const mount = document.querySelector<HTMLElement>('#mad-editor-confluence-mount')
    if (!mount) throw new Error('Mad Editor dialog is not available.')
    createRoot(mount).render(<App initialSource={diagram.source} initialTitle={diagram.title} initialAlignment={diagram.alignment} initialOrder={diagram.order} onSave={onSave} />)
  },
}
