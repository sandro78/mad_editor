import { MermaidDiagram } from '../MermaidDiagram/MermaidDiagram'
import type { FlowAlignment, FlowOrder, MermaidTheme } from '../../mermaid/config'

export type DiagramPreviewProps = {
  source: string
  title?: string
  theme?: MermaidTheme
  alignment?: FlowAlignment
  order?: FlowOrder
}

export function DiagramPreview({ source, title, theme = 'neutral', alignment = 'center', order = 'auto' }: DiagramPreviewProps) {
  return <section className="diagram-preview">
    {title && <h2 className="diagram-preview__title">{title}</h2>}
    <div className="diagram-preview__canvas" data-diagram-canvas><MermaidDiagram key={JSON.stringify([source, theme, alignment, order])} source={source} theme={theme} alignment={alignment} order={order} className="diagram-preview__svg" /></div>
  </section>
}
