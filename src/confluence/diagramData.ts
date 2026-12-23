import type { FlowAlignment, FlowOrder } from '../mermaid/config'

export type ConfluenceDiagramData = {
  source: string
  title: string
  alignment: FlowAlignment
  order: FlowOrder
}

const alignments: readonly FlowAlignment[] = ['left', 'center', 'right', 'top', 'bottom']
const orders: readonly FlowOrder[] = ['auto', 'down', 'up']

export function isFlowAlignment(value: string | undefined): value is FlowAlignment {
  return Boolean(value && alignments.includes(value as FlowAlignment))
}

export function isFlowOrder(value: string | undefined): value is FlowOrder {
  return Boolean(value && orders.includes(value as FlowOrder))
}

export function diagramData(source: string, title = '', alignment?: string, order?: string): ConfluenceDiagramData {
  return {
    source,
    title,
    alignment: isFlowAlignment(alignment) ? alignment : 'center',
    order: isFlowOrder(order) ? order : 'auto',
  }
}
