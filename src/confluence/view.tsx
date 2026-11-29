import { createRoot } from 'react-dom/client'
import { DiagramPreview } from '../components/DiagramPreview/DiagramPreview'
import '../components/DiagramPreview/diagramPreview.css'

function decodeSource(value: string) {
  try {
    return decodeURIComponent(Array.from(atob(value), (character) => `%${character.charCodeAt(0).toString(16).padStart(2, '0')}`).join(''))
  } catch {
    return ''
  }
}

document.querySelectorAll<HTMLElement>('[data-mad-editor-source]').forEach((element) => {
  const source = decodeSource(element.dataset.madEditorSource ?? '')
  createRoot(element).render(<DiagramPreview source={source} />)
})
