import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react'
import Editor, { loader } from '@monaco-editor/react'
import * as monaco from 'monaco-editor/editor/editor.api.js'
import './mermaid/editorLanguage'
import EditorWorker from 'monaco-editor/editor/editor.worker.js?worker'
import { download } from './lib/download'
import { flowchartDirection, isFlowchart, type MermaidTheme, type FlowAlignment, type FlowOrder } from './mermaid/config'
import { blockPosition, moveBlock } from './mermaid/elements/blocks'
import { cylinderSize, isCylinder } from './mermaid/elements/cylinders'
import { edgeId, flowchartRelation } from './mermaid/elements/arrows'
import { starterDiagram } from './diagram/templates'
import { MermaidDiagram } from './components/MermaidDiagram/MermaidDiagram'
import type { ConfluenceDiagramData } from './confluence/diagramData'
import packageJson from '../package.json'

globalThis.MonacoEnvironment = { getWorker: () => new EditorWorker() }
loader.config({ monaco })

/** Gives a multi-branch flow a document-like, left-anchored fan-out. */
export function normalizeFanOut(svg: string) {
  const markerClearance = 8
  const documentSvg = new DOMParser().parseFromString(svg, 'image/svg+xml')
  const groups = [...documentSvg.querySelectorAll<SVGGElement>('g.node')]
  const nodeByKey = new Map(groups.map((group) => [group.id.match(/-flowchart-(.+)-\d+$/)?.[1], group]))
  const nodeKeys = [...nodeByKey.keys()].filter((key): key is string => Boolean(key)).sort((a, b) => b.length - a.length)
  const position = (group: SVGGElement) => isCylinder(group)
    ? { ...blockPosition(group), ...cylinderSize(group) }
    : blockPosition(group)
  const isPathNode = isCylinder
  const edges = [...documentSvg.querySelectorAll<SVGPathElement>('path[data-id]')].map((path) => {
    const relation = flowchartRelation(path)
    const from = nodeKeys.find((key) => relation.startsWith(`${key}_`))
    const to = from ? relation.slice(from.length + 1) : undefined
    return { path, from, to }
  }).filter((edge): edge is { path: SVGPathElement; from: string; to: string } => Boolean(edge.from && edge.to && nodeByKey.has(edge.to)))
  const bySource = new Map<string, typeof edges>()
  edges.forEach((edge) => bySource.set(edge.from, [...(bySource.get(edge.from) ?? []), edge]))
  const byTarget = new Map<string, typeof edges>()
  edges.forEach((edge) => byTarget.set(edge.to, [...(byTarget.get(edge.to) ?? []), edge]))
  const rewrittenEdgeIds = new Set<string>()
  const markRewritten = (path: SVGPathElement) => rewrittenEdgeIds.add(edgeId(path))
  const fanOut = [...bySource.entries()].sort((a, b) => b[1].length - a[1].length).find(([, links]) => links.length >= 3 && links.every((link) => nodeByKey.has(link.to)))
  if (!fanOut) return svg

  const [sourceKey, links] = fanOut
  const source = nodeByKey.get(sourceKey)
  if (!source) return svg
  const sourceBox = position(source)
  const targets = links.map((link) => ({ link, group: nodeByKey.get(link.to)!, box: position(nodeByKey.get(link.to)!) })).sort((a, b) => a.box.x - b.box.x)
  if (targets.some((target) => Math.abs(target.box.y - targets[0].box.y) > 2)) return svg

  // Match Mermaid's compact document layout: anchor the source over the first branch.
  const desiredX = targets[0].box.x + sourceBox.width / 3
  const shiftX = desiredX - sourceBox.x
  const move = moveBlock
  move(source, shiftX)

  const incoming = edges.find((edge) => edge.to === sourceKey && nodeByKey.has(edge.from))
  if (incoming) {
    const parent = nodeByKey.get(incoming.from)!
    const originalParentBox = position(parent)
    const parentCluster = [...documentSvg.querySelectorAll<SVGGElement>('g.cluster')]
      .map((group) => ({ group, rect: group.querySelector<SVGRectElement>('rect') }))
      .filter((item): item is { group: SVGGElement; rect: SVGRectElement } => Boolean(item.rect))
      .filter(({ rect }) => {
        const x = Number(rect.getAttribute('x')), y = Number(rect.getAttribute('y'))
        const width = Number(rect.getAttribute('width')), height = Number(rect.getAttribute('height'))
        return x <= originalParentBox.x && x + width >= originalParentBox.x && y <= originalParentBox.y && y + height >= originalParentBox.y
      })
      .sort((a, b) => Number(a.rect.getAttribute('width')) * Number(a.rect.getAttribute('height')) - Number(b.rect.getAttribute('width')) * Number(b.rect.getAttribute('height')))[0]
    parentCluster?.group.setAttribute('transform', `translate(${shiftX}, 0)`)
    move(parent, shiftX)
    const parentBox = position(parent)
    const movedSource = position(source)
    incoming.path.setAttribute('d', `M${parentBox.x},${parentBox.y + parentBox.height / 2}L${parentBox.x},${movedSource.y - movedSource.height / 2 - markerClearance}`)
    markRewritten(incoming.path)
    const edgeLabel = documentSvg.querySelector<SVGGElement>(`.edgeLabel .label[data-id="${incoming.path.dataset.id}"]`)?.closest('g.edgeLabel')
    edgeLabel?.setAttribute('transform', `translate(${parentBox.x}, ${(parentBox.y + movedSource.y) / 2})`)
  }

  const movedSource = position(source)
  targets.forEach(({ link, box }, index) => {
    const startX = movedSource.x - movedSource.width / 3 + (index * (movedSource.width * 2 / 3)) / Math.max(1, targets.length - 1)
    const startY = movedSource.y + movedSource.height / 2
    const endY = box.y - box.height / 2 - markerClearance
    if (index === 0) {
      link.path.setAttribute('d', `M${startX},${startY}L${box.x},${endY}`)
      markRewritten(link.path)
      return
    }
    const laneY = startY + 15 + (targets.length - 1 - index) * 15
    const radius = 7
    link.path.setAttribute('d', `M${startX},${startY}L${startX},${laneY - radius}Q${startX},${laneY} ${startX + radius},${laneY}L${box.x - radius},${laneY}Q${box.x},${laneY} ${box.x},${laneY + radius}L${box.x},${endY}`)
    markRewritten(link.path)
  })

  const fanOutSources = new Set([sourceKey])
  const mergeTargets = new Set<string>()
  const mergeEdgeIds = new Set<string>()
  const shiftedNodeKeys = new Set<string>()
  const shiftedNodeDeltas = new Map<string, number>()

  const containingCluster = (box: ReturnType<typeof position>) => [...documentSvg.querySelectorAll<SVGGElement>('g.cluster')]
    .map((group) => ({ group, rect: group.querySelector<SVGRectElement>('rect') }))
    .filter((item): item is { group: SVGGElement; rect: SVGRectElement } => Boolean(item.rect))
    .filter(({ rect }) => {
      const x = Number(rect.getAttribute('x')), y = Number(rect.getAttribute('y'))
      const width = Number(rect.getAttribute('width')), height = Number(rect.getAttribute('height'))
      return x <= box.x && x + width >= box.x && y <= box.y && y + height >= box.y
    })
    .sort((a, b) => Number(a.rect.getAttribute('width')) * Number(a.rect.getAttribute('height')) - Number(b.rect.getAttribute('width')) * Number(b.rect.getAttribute('height')))[0]

  // A merge needs separate landing ports.  For wide merges (the API handler in
  // the volumes diagram) move the whole downstream section to the left first;
  // moving only the receiving node is what previously left edges hanging in air.
  ;[...byTarget.entries()].forEach(([key, incomingEdges]) => {
    if (key === sourceKey || incomingEdges.length < 2 || !nodeByKey.has(key)) return
    const target = nodeByKey.get(key)!
    // Preserve Mermaid's native routing for non-rectangular targets (such as
    // the cylinder used for VOLUMES); it will be translated as a whole below.
    if (isPathNode(target)) return
    const incomingLinks = incomingEdges
      .filter((edge) => !fanOutSources.has(edge.from) && nodeByKey.has(edge.from))
      .sort((a, b) => position(nodeByKey.get(a.from)!).x - position(nodeByKey.get(b.from)!).x)
    if (incomingLinks.length < 2) return

    mergeTargets.add(key)
    if (incomingLinks.length >= 3) {
      const beforeMove = position(target)
      const outgoingCount = new Set((bySource.get(key) ?? [])
        .filter((edge) => nodeByKey.has(edge.to))
        .map((edge) => edge.to)).size
      const hasMutualRelation = (bySource.get(key) ?? []).some((edge) =>
        (bySource.get(edge.to) ?? []).some((returnEdge) => returnEdge.to === key))
      // Put a shared resource below the centre of the operations that use it.
      // Anchoring it to the first source works for a processing node that fans
      // out again, but makes a wide row (CONFIG/JOURNAL/DATA → FS) drag a
      // terminal resource and its routes far off to the left.
      const desiredX = outgoingCount < 2 || hasMutualRelation
        ? incomingLinks.reduce((sum, edge) => sum + position(nodeByKey.get(edge.from)!).x, 0) / incomingLinks.length
        : position(nodeByKey.get(incomingLinks[0].from)!).x + beforeMove.width / 3
      const delta = desiredX - beforeMove.x
      const hasMergedDescendant = (() => {
        const queue = [key]
        const seen = new Set(queue)
        while (queue.length) {
          const current = queue.shift()!
          for (const edge of bySource.get(current) ?? []) {
            if (mergeTargets.has(edge.to)) return true
            if (!seen.has(edge.to)) {
              seen.add(edge.to)
              queue.push(edge.to)
            }
          }
        }
        return false
      })()
      if (Math.abs(delta) > 1 && !hasMergedDescendant) {
        const descendants = new Set<string>([key])
        const queue = [key]
        while (queue.length) {
          const current = queue.shift()!
          ;(bySource.get(current) ?? []).forEach((edge) => {
            if (!descendants.has(edge.to)) {
              descendants.add(edge.to)
              queue.push(edge.to)
            }
          })
        }
        const shiftedClusters = new Set<SVGGElement>()
        descendants.forEach((nodeKey) => {
          const node = nodeByKey.get(nodeKey)
          if (!node) return
          const cluster = containingCluster(position(node))
          if (cluster && !shiftedClusters.has(cluster.group)) {
            cluster.group.setAttribute('transform', `translate(${delta}, 0)`)
            shiftedClusters.add(cluster.group)
          }
          move(node, delta)
          shiftedNodeKeys.add(nodeKey)
          shiftedNodeDeltas.set(nodeKey, (shiftedNodeDeltas.get(nodeKey) ?? 0) + delta)
        })
      }
    }

    const targetBox = position(target)
    incomingLinks.forEach((edge, index) => {
      const from = position(nodeByKey.get(edge.from)!)
      const targetX = targetBox.x + (index - (incomingLinks.length - 1) / 2) * (targetBox.width / (incomingLinks.length + 1))
      const hasStartMarker = edge.path.hasAttribute('marker-start')
      const startY = from.y + from.height / 2 + (hasStartMarker ? markerClearance : 0)
      const endY = targetBox.y - targetBox.height / 2 - markerClearance
      const radius = 7
      if (Math.abs(from.x - targetX) < 2) {
        edge.path.setAttribute('d', `M${from.x},${startY}L${targetX},${endY}`)
      } else {
        const laneY = startY + 20 * Math.max(1, index)
        const direction = targetX > from.x ? 1 : -1
        edge.path.setAttribute('d', `M${from.x},${startY}L${from.x},${laneY - radius}Q${from.x},${laneY} ${from.x + direction * radius},${laneY}L${targetX - direction * radius},${laneY}Q${targetX},${laneY} ${targetX},${laneY + radius}L${targetX},${endY}`)
      }
      mergeEdgeIds.add(edgeId(edge.path))
      markRewritten(edge.path)
    })
  })

  // Apply the same routing to smaller fan-outs such as API handlers → two implementations.
  ;[...bySource.entries()].filter(([key, outgoing]) => key !== sourceKey && outgoing.length >= 2 && outgoing.every((edge) => nodeByKey.has(edge.to))).forEach(([key, outgoing]) => {
    // A bridge leading to an already positioned shared resource must retain
    // Mermaid's column. Moving it to its first child would undo that resource
    // placement (CLI → FS in the agent diagram).
    if (outgoing.some((edge) => mergeTargets.has(edge.to))) return
    const fan = nodeByKey.get(key)
    if (!fan) return
    const fanTargets = outgoing.map((link) => ({ link, box: position(nodeByKey.get(link.to)!) })).sort((a, b) => a.box.x - b.box.x)
    if (fanTargets.some((target) => Math.abs(target.box.y - fanTargets[0].box.y) > 2)) return
    const fanBox = position(fan)
    // A fan-out belongs over its first (left-most) child. This is especially
    // important for HANDLER: it is a merge for its inputs, but a left-anchored
    // source for CLI/FS beneath it.
    move(fan, fanTargets[0].box.x + fanBox.width / 3 - fanBox.x)
    const movedFan = position(fan)
    fanOutSources.add(key)
    if (mergeTargets.has(key)) {
      const inputs = [...(byTarget.get(key) ?? [])]
        .filter((edge) => nodeByKey.has(edge.from))
        .sort((a, b) => position(nodeByKey.get(a.from)!).x - position(nodeByKey.get(b.from)!).x)
      inputs.forEach((edge, index) => {
        const from = position(nodeByKey.get(edge.from)!)
        const entryX = movedFan.x + (index - (inputs.length - 1) / 2) * (movedFan.width / (inputs.length + 1))
        const startY = from.y + from.height / 2 + (edge.path.hasAttribute('marker-start') ? markerClearance : 0)
        const endY = movedFan.y - movedFan.height / 2 - markerClearance
        const radius = 7
        if (Math.abs(from.x - entryX) < 2) {
          edge.path.setAttribute('d', `M${from.x},${startY}L${entryX},${endY}`)
        } else {
          const laneY = startY + 20 * Math.max(1, index)
          const direction = entryX > from.x ? 1 : -1
          edge.path.setAttribute('d', `M${from.x},${startY}L${from.x},${laneY - radius}Q${from.x},${laneY} ${from.x + direction * radius},${laneY}L${entryX - direction * radius},${laneY}Q${entryX},${laneY} ${entryX},${laneY + radius}L${entryX},${endY}`)
        }
        markRewritten(edge.path)
      })
    }
    fanTargets.forEach(({ link, box }, index) => {
      const startX = movedFan.x - movedFan.width / 3 + (index * (movedFan.width * 2 / 3)) / Math.max(1, fanTargets.length - 1)
      const startY = movedFan.y + movedFan.height / 2
      const endY = box.y - box.height / 2 - markerClearance
      const laneY = startY + 20 + (fanTargets.length - 1 - index) * 14
      const radius = 7
      if (Math.abs(startX - box.x) < 2) {
        link.path.setAttribute('d', `M${startX},${startY}L${box.x},${endY}`)
      } else {
        link.path.setAttribute('d', `M${startX},${startY}L${startX},${laneY - radius}Q${startX},${laneY} ${startX + radius},${laneY}L${box.x - radius},${laneY}Q${box.x},${laneY} ${box.x},${laneY + radius}L${box.x},${endY}`)
      }
      markRewritten(link.path)
    })
  })

  // Normalize lower merge routes (e.g. PREP/FREE → FS) into compact, rounded elbows.
  // Cylinders normally receive links at their side tangents. For a document
  // diagram it reads much better when downward dependencies enter the top
  // ellipse, just like ordinary blocks. Give each incoming link its own port.
  ;[...byTarget.entries()].forEach(([targetKey, incomingEdges]) => {
    const target = nodeByKey.get(targetKey)
    if (!target || !isPathNode(target)) return
    const links = incomingEdges
      .filter((edge) => shiftedNodeDeltas.get(edge.from) !== undefined && shiftedNodeDeltas.get(edge.from) === shiftedNodeDeltas.get(edge.to))
      .sort((a, b) => position(nodeByKey.get(a.from)!).x - position(nodeByKey.get(b.from)!).x)
    if (!links.length) return
    const targetBox = position(target)
    links.forEach((edge, index) => {
      const from = position(nodeByKey.get(edge.from)!)
      const targetX = targetBox.x + (index - (links.length - 1) / 2) * Math.min(targetBox.width * 0.32, 38)
      const startY = from.y + from.height / 2 + (edge.path.hasAttribute('marker-start') ? markerClearance : 0)
      const endY = targetBox.y - targetBox.height / 2 - markerClearance
      const laneY = startY + 20 + index * 12
      const direction = targetX > from.x ? 1 : -1
      const radius = 7
      edge.path.removeAttribute('transform')
      edge.path.setAttribute('d', `M${from.x},${startY}L${from.x},${laneY - radius}Q${from.x},${laneY} ${from.x + direction * radius},${laneY}L${targetX - direction * radius},${laneY}Q${targetX},${laneY} ${targetX},${laneY + radius}L${targetX},${endY}`)
      markRewritten(edge.path)
    })
  })
  const lowerEdges = edges.filter((edge) => {
    if (fanOutSources.has(edge.from) || mergeEdgeIds.has(edgeId(edge.path)) || rewrittenEdgeIds.has(edgeId(edge.path)) || !nodeByKey.has(edge.from) || !nodeByKey.has(edge.to)) return false
    const from = position(nodeByKey.get(edge.from)!)
    const to = position(nodeByKey.get(edge.to)!)
    // A target with multiple incoming links must be processed even when one
    // source is vertically aligned (VCLI/MOUNT → VOLUMES).
    return to.y > from.y && (Math.abs(to.x - from.x) >= 24 || (byTarget.get(edge.to)?.length ?? 0) > 1)
  })
  const entriesByTarget = new Map<string, typeof lowerEdges>()
  lowerEdges.forEach((edge) => entriesByTarget.set(edge.to, [...(entriesByTarget.get(edge.to) ?? []), edge]))
  lowerEdges.forEach((edge) => {
    const from = position(nodeByKey.get(edge.from)!)
    const to = position(nodeByKey.get(edge.to)!)
    const siblings = [...(entriesByTarget.get(edge.to) ?? [])].sort((a, b) => position(nodeByKey.get(a.from)!).x - position(nodeByKey.get(b.from)!).x)
    const entryIndex = siblings.indexOf(edge)
    const targetX = to.x + (entryIndex - (siblings.length - 1) / 2) * Math.min(to.width * 0.28, 72)
    const startY = from.y + from.height / 2
    const endY = to.y - to.height / 2 - markerClearance
    const laneY = Math.max(startY + 24, endY - 42)
    const radius = 7
    edge.path.setAttribute('d', `M${from.x},${startY}L${from.x},${laneY - radius}Q${from.x},${laneY} ${from.x + (targetX > from.x ? radius : -radius)},${laneY}L${targetX + (targetX > from.x ? -radius : radius)},${laneY}Q${targetX},${laneY} ${targetX},${laneY + radius}L${targetX},${endY}`)
    markRewritten(edge.path)
  })

  // Edges are not children of Mermaid's cluster groups.  Every edge touching
  // a shifted descendant therefore needs new coordinates, including upward
  // dependencies between the logic and sections.
  edges.forEach((edge) => {
    if (rewrittenEdgeIds.has(edgeId(edge.path)) || (!shiftedNodeKeys.has(edge.from) && !shiftedNodeKeys.has(edge.to))) return
    const from = position(nodeByKey.get(edge.from)!)
    const to = position(nodeByKey.get(edge.to)!)
    const downward = to.y >= from.y
    const startY = from.y + (downward ? from.height / 2 : -from.height / 2) + (edge.path.hasAttribute('marker-start') ? (downward ? markerClearance : -markerClearance) : 0)
    const endY = to.y + (downward ? -to.height / 2 - markerClearance : to.height / 2 + markerClearance)
    const direction = to.x >= from.x ? 1 : -1
    const radius = 7
    if (Math.abs(to.x - from.x) < 2) {
      edge.path.setAttribute('d', `M${from.x},${startY}L${to.x},${endY}`)
    } else {
      const laneY = (startY + endY) / 2
      edge.path.setAttribute('d', `M${from.x},${startY}L${from.x},${laneY - (downward ? radius : -radius)}Q${from.x},${laneY} ${from.x + direction * radius},${laneY}L${to.x - direction * radius},${laneY}Q${to.x},${laneY} ${to.x},${laneY + (downward ? radius : -radius)}L${to.x},${endY}`)
    }
  })

  // Mermaid calculates the viewBox before this post-processing.  Once a nested
  // section is anchored left, its nodes can legitimately extend past x=0; keep
  // the complete drawing in the exported SVG rather than clipping those nodes
  // and leaving only their edge paths visible.
  const originalViewBox = documentSvg.documentElement.getAttribute('viewBox')?.split(/[ ,]+/).map(Number)
  if (originalViewBox?.length === 4) {
    const boxes = [...nodeByKey.values()].map(position)
    const minX = Math.min(originalViewBox[0], ...boxes.map((box) => box.x - box.width / 2 - 32))
    const maxX = Math.max(originalViewBox[0] + originalViewBox[2], ...boxes.map((box) => box.x + box.width / 2 + 32))
    documentSvg.documentElement.setAttribute('viewBox', `${minX} ${originalViewBox[1]} ${maxX - minX} ${originalViewBox[3]}`)
  }
  return new XMLSerializer().serializeToString(documentSvg.documentElement)
}

export type MadEditorProps = {
  /** Initial macro body. When supplied, the host owns persistence. */
  initialSource?: string
  /** Other saved macro properties. */
  initialTitle?: string
  initialAlignment?: FlowAlignment
  initialOrder?: FlowOrder
  /** Called by an embedding host when the user explicitly saves. */
  onSave?: (diagram: ConfluenceDiagramData) => void
}

export default function App({ initialSource, initialTitle = '', initialAlignment = 'center', initialOrder = 'auto', onSave }: MadEditorProps) {
  const editorRef = useRef<monaco.editor.IStandaloneCodeEditor | null>(null)
  const copyTimerRef = useRef<number>()
  const uploadInputRef = useRef<HTMLInputElement>(null)
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'error'>('idle')
  const [history, setHistory] = useState({ undo: false, redo: false })
  const [editorWidth, setEditorWidth] = useState(42)
  const [source, setSource] = useState(() => initialSource ?? localStorage.getItem('mermaid-source') ?? starterDiagram)
  const [theme, setTheme] = useState<MermaidTheme>('neutral')
  const [title, setTitle] = useState(initialTitle)
  const [alignment, setAlignment] = useState<FlowAlignment>(initialAlignment)
  const [order, setOrder] = useState<FlowOrder>(initialOrder)
  const [zoom, setZoom] = useState(115)
  const [zoomInput, setZoomInput] = useState('115')
  const [zoomMode, setZoomMode] = useState<'custom' | 'fit' | 'fill'>('custom')
  const [isZoomEditing, setIsZoomEditing] = useState(false)
  const [isZoomMenuOpen, setIsZoomMenuOpen] = useState(false)
  const zoomInputRef = useRef<HTMLInputElement>(null)
  const zoomControlRef = useRef<HTMLDivElement>(null)
  const [svg, setSvg] = useState('')
  const [exportError, setExportError] = useState('')
  const direction = flowchartDirection(source)
  const currentAlignment = direction === 'vertical' && (alignment === 'left' || alignment === 'right') ? alignment
    : direction === 'horizontal' && (alignment === 'top' || alignment === 'bottom') ? alignment : 'center'

  useEffect(() => {
    // A Confluence macro must never leak its draft into the browser's local
    // storage, where it could become the initial value of another macro.
    if (initialSource === undefined) localStorage.setItem('mermaid-source', source)
  }, [initialSource, source])
  useEffect(() => () => window.clearTimeout(copyTimerRef.current), [])
  useEffect(() => {
    if (isZoomEditing) zoomInputRef.current?.focus()
  }, [isZoomEditing])
  useEffect(() => {
    const closeZoomMenu = (event: MouseEvent) => {
      if (!zoomControlRef.current?.contains(event.target as Node)) setIsZoomMenuOpen(false)
    }
    document.addEventListener('mousedown', closeZoomMenu)
    return () => document.removeEventListener('mousedown', closeZoomMenu)
  }, [])

  const charCount = useMemo(() => source.length.toLocaleString('en-US'), [source])
  const handleSvgChange = useCallback((nextSvg: string) => setSvg(nextSvg), [])

  const handleEditorMount = (editor: monaco.editor.IStandaloneCodeEditor) => {
    editorRef.current = editor
    const updateHistory = () => {
      const model = editor.getModel()
      setHistory({ undo: model?.canUndo() ?? false, redo: model?.canRedo() ?? false })
    }
    const listener = editor.onDidChangeModelContent(() => queueMicrotask(updateHistory))
    editor.onDidDispose(() => { listener.dispose(); editorRef.current = null })
    updateHistory()
  }

  const applyZoom = (value: number) => {
    const next = Math.max(10, Math.min(5000, Math.round(value)))
    setZoom(next)
    setZoomInput(String(next))
    setZoomMode('custom')
  }

  // Numeric zoom is relative to Fit, so convert Fill to that same scale.
  const currentZoom = () => {
    if (zoomMode === 'custom') return zoom
    if (zoomMode === 'fit') return 100
    const canvas = document.querySelector<HTMLElement>('[data-diagram-canvas]')
    const renderedSvg = canvas?.querySelector<SVGSVGElement>('.diagram svg')
    const viewBox = renderedSvg?.getAttribute('viewBox')?.trim().split(/[ ,]+/).map(Number)
    const width = viewBox?.[2] || Number.parseFloat(renderedSvg?.getAttribute('width') || '')
    const height = viewBox?.[3] || Number.parseFloat(renderedSvg?.getAttribute('height') || '')
    const bounds = canvas?.getBoundingClientRect()
    if (!width || !height || !bounds?.width || !bounds.height) return 100
    const x = Math.max(0.1, (bounds.width - 72) / width)
    const y = Math.max(0.1, (bounds.height - 72) / height)
    return 100 * Math.max(x, y) / Math.min(x, y)
  }

  const selectZoomMode = (mode: 'fit' | 'fill') => {
    setZoomMode(mode)
    setIsZoomEditing(false)
    setIsZoomMenuOpen(false)
  }

  const exportSource = useCallback(() => download('diagram.mmd', source, 'text/plain;charset=utf-8'), [source])
  const uploadSource = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    // Clear the control immediately, so selecting the same file again also
    // triggers a change event.
    event.target.value = ''
    if (!file) return

    try {
      setSource(await file.text())
      editorRef.current?.focus()
    } catch {
      window.alert(`Unable to read “${file.name}”. Please choose a text .mmd file.`)
    }
  }
  const saveDiagram = () => {
    if (!onSave) return
    const nextTitle = window.prompt('Diagram title (optional)', title)
    if (nextTitle === null) return
    setTitle(nextTitle)
    onSave({ source, title: nextTitle, alignment, order })
  }
  const copySource = async () => {
    window.clearTimeout(copyTimerRef.current)
    try {
      let copied = false
      if (navigator.clipboard?.writeText) {
        try {
          await navigator.clipboard.writeText(source)
          copied = true
        } catch {
          // Confluence can deny the modern Clipboard API even after a click.
          // Fall back to the browser command below.
        }
      }
      if (!copied) {
        // The editor is served in an iframe. On HTTP Confluence the iframe is
        // not focused, but the same-origin top document is, so use it for the
        // legacy copy command.
        let copyDocument = document
        try {
          copyDocument = window.top?.document ?? document
        } catch {
          // A cross-origin embed cannot expose its top document.
        }
        const textarea = copyDocument.createElement('textarea')
        textarea.value = source
        textarea.setAttribute('readonly', '')
        textarea.style.cssText = 'position:fixed;opacity:0'
        copyDocument.body.appendChild(textarea)
        textarea.focus()
        textarea.select()
        copied = copyDocument.execCommand('copy')
        textarea.remove()
        if (!copied) throw new Error('The browser rejected the copy command.')
      }
      setCopyStatus('copied')
    } catch {
      setCopyStatus('error')
    }
    copyTimerRef.current = window.setTimeout(() => setCopyStatus('idle'), 2500)
  }
  const exportPng = useCallback(async () => {
    if (!svg) return
    setExportError('')
    try {
      const exportSvg = svg.replace(/<br(\s[^>]*)?>/gi, '<br$1 />')
      const parsedSvg = new DOMParser().parseFromString(exportSvg, 'image/svg+xml').documentElement
      const viewBox = parsedSvg.getAttribute('viewBox')?.split(/[ ,]+/).map(Number)
      const width = viewBox?.[2] || Number.parseFloat(parsedSvg.getAttribute('width') || '') || 1200
      const height = viewBox?.[3] || Number.parseFloat(parsedSvg.getAttribute('height') || '') || 800
      const canvas = document.createElement('canvas')
      canvas.width = Math.round(width * 2)
      canvas.height = Math.round(height * 2)
      const context = canvas.getContext('2d')!
      const image = new Image()
      const imageUrl = URL.createObjectURL(new Blob([exportSvg], { type: 'image/svg+xml;charset=utf-8' }))
      await new Promise<void>((resolve, reject) => {
        image.onload = () => resolve()
        image.onerror = () => reject(new Error('the browser could not open the SVG for export'))
        image.src = imageUrl
      })
      context.fillStyle = theme === 'dark' ? '#111827' : '#ffffff'
      context.fillRect(0, 0, canvas.width, canvas.height)
      context.drawImage(image, 0, 0, canvas.width, canvas.height)
      URL.revokeObjectURL(imageUrl)
      canvas.toBlob((blob) => {
        if (blob) download('diagram.png', blob, 'image/png')
        else setExportError('Unable to create the PNG file.')
      }, 'image/png')
    } catch (reason) {
      setExportError(`Unable to export PNG: ${reason instanceof Error ? reason.message : 'unknown error'}`)
    }
  }, [svg, theme])

  return <main className="app-shell">
    <header className="topbar">
      <div className="brand"><span className="brand-mark">M</span><span>Mad Editor</span><span className="badge">v{packageJson.version}</span></div>
      <div className="top-actions">
        {onSave && <button className="primary-button" onClick={saveDiagram}>Save diagram</button>}
        <button className="primary-button" onClick={exportPng} disabled={!svg}>Download PNG ↓</button>
      </div>
    </header>

    <section className="workspace" style={{ gridTemplateColumns: `minmax(0, ${editorWidth}fr) 8px minmax(0, ${100 - editorWidth}fr)` }}>
      <aside className="editor-panel" id="source-panel">
        <div className="panel-header panel-header--compact">
          <h1>Source</h1>
          <div className="editor-actions" role="toolbar" aria-label="Source actions">
            <div className="editor-actions__group">
              <button type="button" className={`copy-source copy-source--${copyStatus}`} onClick={copySource}><span aria-live="polite">{copyStatus === 'copied' ? '✓ Copied' : copyStatus === 'error' ? 'Copy failed' : 'Copy source'}</span></button>
              <input ref={uploadInputRef} className="source-upload-input" type="file" accept=".mmd,.mermaid,stext/plain" aria-label="Upload Mermaid source file" onChange={uploadSource} />
              <button type="button" onClick={() => uploadInputRef.current?.click()}>Upload .mmd</button>
              <button type="button" onClick={exportSource}>Download .mmd</button>
            </div>
            <div className="editor-actions__group">
              <button type="button" disabled={!history.undo} aria-label="Undo" title="Undo" onClick={() => { editorRef.current?.focus(); editorRef.current?.trigger('toolbar', 'undo', null) }}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 7 5 11l4 4M5 11h9a5 5 0 0 1 5 5" /></svg></button>
              <button type="button" disabled={!history.redo} aria-label="Redo" title="Redo" onClick={() => { editorRef.current?.focus(); editorRef.current?.trigger('toolbar', 'redo', null) }}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 7 4 4-4 4m4-4h-9a5 5 0 0 0-5 5" /></svg></button>
            </div>
          </div>
        </div>
        <div className="editor-wrap"><Editor height="100%" defaultLanguage="mermaid" value={source} onMount={handleEditorMount} onChange={(value) => setSource(value ?? '')} theme="mermaid-dark" options={{ minimap: { enabled: false }, fontSize: 14, lineHeight: 23, padding: { top: 18 }, scrollBeyondLastLine: false, wordWrap: 'off', automaticLayout: true }} /></div>
        <footer className="editor-footer"><span>{charCount} characters</span></footer>
      </aside>

      <div className="panel-resizer" role="separator" tabIndex={0} aria-label="Resize source panel" aria-controls="source-panel" aria-orientation="vertical" aria-valuemin={20} aria-valuemax={80} aria-valuenow={Math.round(editorWidth)}
        onPointerDown={(event) => { event.currentTarget.setPointerCapture(event.pointerId) }}
        onPointerMove={(event) => {
          if (!event.currentTarget.hasPointerCapture(event.pointerId)) return
          const bounds = event.currentTarget.parentElement!.getBoundingClientRect()
          setEditorWidth(Math.max(20, Math.min(80, (event.clientX - bounds.left) / bounds.width * 100)))
        }}
        onKeyDown={(event) => {
          if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
          event.preventDefault()
          setEditorWidth((width) => Math.max(20, Math.min(80, width + (event.key === 'ArrowLeft' ? -2 : 2))))
        }} />

      <section className="preview-panel">
        <div className="preview-header preview-header--compact">
          <h2>Preview</h2>
          <div className="controls">
            {direction && <div className="alignment-controls" role="group" aria-label="Flowchart alignment">
              {(direction === 'vertical' ? ([['left', 'Align left', 'M3 4h16M3 9h10M3 14h16M3 19h10'], ['center', 'Align center', 'M3 4h16M6 9h10M3 14h16M6 19h10'], ['right', 'Align right', 'M3 4h16M9 9h10M3 14h16M9 19h10']] as const) : ([['top', 'Align top', 'M4 3v16M9 3v10M14 3v16M19 3v10'], ['center', 'Align center', 'M4 3v16M9 6v10M14 3v16M19 6v10'], ['bottom', 'Align bottom', 'M4 3v16M9 9v10M14 3v16M19 9v10']] as const)).map(([value, label, path]) => <button key={value} type="button" aria-label={label} title={label} aria-pressed={currentAlignment === value} onClick={() => setAlignment(value)}><svg viewBox="0 0 22 22" aria-hidden="true"><path d={path} /></svg></button>)}
            </div>}
            {isFlowchart(source) && <div className="alignment-controls" role="group" aria-label="Flowchart reading order">
              {([['down', 'Source order: top to bottom', 'M11 3v15M6 13l5 5 5-5'], ['up', 'Source order: bottom to top', 'M11 19V4M6 9l5-5 5 5']] as const).map(([value, label, path]) => <button key={value} type="button" aria-label={label} title={label} aria-pressed={order === value} onClick={() => setOrder((current) => current === value ? 'auto' : value)}><svg viewBox="0 0 22 22" aria-hidden="true"><path d={path} /></svg></button>)}
            </div>}
            <label className="theme-selector">
              <span>Tile Theme:</span>
              <select value={theme} onChange={(event) => setTheme(event.target.value as MermaidTheme)}>
                <option value="neutral">Document</option>
                <option value="default">Light</option>
                <option value="forest">Forest</option>
                <option value="dark">Dark</option>
              </select>
            </label>
            <div className="zoom" ref={zoomControlRef}>
              <button type="button" aria-label="Zoom out" onClick={() => applyZoom(currentZoom() - 10)}>−</button>
              <div className="zoom-value">
                {isZoomEditing ? <input ref={zoomInputRef} aria-label="Zoom percentage" type="text" inputMode="numeric" pattern="[0-9]*" value={zoomInput}
                  onChange={(event) => {
                    const value = event.target.value.replace(/[^0-9]/g, '')
                    setZoomInput(value)
                    const number = Number(value)
                    if (value !== '' && Number.isInteger(number) && number >= 10 && number <= 5000) {
                      setZoom(number)
                      setZoomMode('custom')
                    }
                  }}
                  onBlur={() => {
                    applyZoom(zoomInput === '' ? zoom : Number(zoomInput) || zoom)
                    setIsZoomEditing(false)
                  }}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') event.currentTarget.blur()
                    if (event.key === 'Escape') {
                      setZoomInput(String(zoom))
                      setIsZoomEditing(false)
                    }
                  }} /> : <button type="button" className="zoom-display" aria-label="Edit zoom" onClick={() => { setZoomInput(String(Math.round(currentZoom()))); setIsZoomEditing(true) }}><span>Zoom:</span><strong>{zoomMode === 'fit' ? 'Fit' : zoomMode === 'fill' ? 'Fill' : `${zoom}%`}</strong></button>}
                {isZoomEditing && <><span className="zoom-label" aria-hidden="true">Zoom:</span><span aria-hidden="true">%</span></>}
                <button type="button" className="zoom-menu-trigger" aria-label="Zoom options" aria-haspopup="listbox" aria-expanded={isZoomMenuOpen} onMouseDown={(event) => event.preventDefault()} onClick={() => setIsZoomMenuOpen((open) => !open)}><span aria-hidden="true">▾</span></button>
                {isZoomMenuOpen && <div className="zoom-menu" role="listbox" aria-label="Zoom options">
                  <button type="button" role="option" aria-selected={zoomMode === 'fit'} onClick={() => selectZoomMode('fit')}>Fit</button>
                  <button type="button" role="option" aria-selected={zoomMode === 'fill'} onClick={() => selectZoomMode('fill')}>Fill</button>
                  {[100, 200, 400, 800].map((value) => <button key={value} type="button" role="option" aria-selected={zoomMode === 'custom' && zoom === value} onClick={() => { applyZoom(value); setIsZoomEditing(false); setIsZoomMenuOpen(false) }}>{value}%</button>)}
                </div>}
              </div>
              <button type="button" aria-label="Zoom in" onClick={() => applyZoom(currentZoom() + 10)}>+</button>
            </div>
          </div>
        </div>
        <div className={`canvas${theme === 'dark' ? ' canvas--dark' : ''}`} data-diagram-canvas aria-live="polite">
          <MermaidDiagram source={source} theme={theme} zoom={zoomMode === 'custom' ? zoom / 100 : 1} zoomMode={zoomMode === 'fill' ? 'fill' : 'fit'} alignment={currentAlignment} order={order} className="diagram" onSvgChange={handleSvgChange} />
        </div>
        <div className="preview-footer"><span><b /> Auto-update enabled</span><span>{exportError || 'Mermaid 11'}</span></div>
      </section>
    </section>
  </main>
}
