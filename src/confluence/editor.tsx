import { createRoot } from 'react-dom/client'
import App from '../App'
import '../styles.css'

export type MadEditorConfluenceApi = {
  open: (options: { source: string; onSave: (source: string) => void }) => void
}

declare global {
  interface Window { MadEditorConfluence?: MadEditorConfluenceApi }
}

window.MadEditorConfluence = {
  open({ source, onSave }) {
    const mount = document.querySelector<HTMLElement>('#mad-editor-confluence-mount')
    if (!mount) throw new Error('Mad Editor dialog is not available.')
    createRoot(mount).render(<App initialSource={source} onSave={onSave} />)
  },
}
