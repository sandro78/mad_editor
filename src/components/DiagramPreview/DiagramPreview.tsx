import { MermaidDiagram } from '../MermaidDiagram/MermaidDiagram'
import type { FlowAlignment, MermaidTheme } from '../../mermaid/config'

export type DiagramPreviewProps = {
  source: string
  title?: string
  theme?: MermaidTheme
  alignment?: FlowAlignment
}

export function DiagramPreview({ source, title, theme = 'neutral', alignment = 'center' }: DiagramPreviewProps) {
  return <section className="diagram-preview">
    {title && <h2 className="diagram-preview__title">{title}</h2>}
    <div className="diagram-preview__canvas" data-diagram-canvas><MermaidDiagram key={JSON.stringify([source, theme, alignment])} source={source} theme={theme} alignment={alignment} className="diagram-preview__svg" /></div>
  </section>
}
