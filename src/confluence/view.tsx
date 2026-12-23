import { createRoot } from 'react-dom/client'
import { DiagramPreview } from '../components/DiagramPreview/DiagramPreview'
import '../components/DiagramPreview/diagramPreview.css'
import { diagramData } from './diagramData'

function decodeSource(value: string) {
  try {
    return decodeURIComponent(Array.from(atob(value), (character) => `%${character.charCodeAt(0).toString(16).padStart(2, '0')}`).join(''))
  } catch {
    return ''
  }
}

document.querySelectorAll<HTMLElement>('[data-mad-editor-source]').forEach((element) => {
  const diagram = diagramData(
    decodeSource(element.dataset.madEditorSource ?? ''),
    decodeSource(element.dataset.madEditorTitle ?? ''),
    element.dataset.madEditorAlignment,
    element.dataset.madEditorOrder,
  )
  createRoot(element).render(<DiagramPreview source={diagram.source} title={diagram.title} alignment={diagram.alignment} order={diagram.order} />)
})
