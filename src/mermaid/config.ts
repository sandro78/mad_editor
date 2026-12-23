import mermaid from 'mermaid'
import elkLayouts from '@mermaid-js/layout-elk'

type AmdWindow = Window & typeof globalThis & { define?: unknown }

async function withoutAmdDefine<T>(load: () => Promise<T>) {
  const browserWindow = window as AmdWindow
  const amdDefine = browserWindow.define
  try {
    browserWindow.define = undefined
    return await load()
  } finally {
    browserWindow.define = amdDefine
  }
}

// ELK ships as a UMD bundle. Monaco's CDN loader publishes a global AMD
// `define`, which makes ELK register an anonymous AMD module in Monaco's
// loader. Hide that global both while ELK is loaded and while the algorithm
// performs lazy imports.
const elkLayoutsWithoutAmdConflict = elkLayouts.map((layout) => ({
  ...layout,
  loader: async () => {
    const algorithm = await withoutAmdDefine(() => layout.loader())
    return {
      ...algorithm,
      render: async (...args: Parameters<typeof algorithm.render>) => {
        const [layoutData] = args
        if ((layoutData.config.elk as (typeof layoutData.config.elk & { madReverseModelOrder?: boolean }))?.madReverseModelOrder) {
          layoutData.nodes.reverse()
          layoutData.edges.reverse()
        }
        for (const node of layoutData.nodes) {
          if (!node.isGroup && ['diamond', 'question'].includes(node.shape ?? '') && /(?:^|\s)decision(?:\s|$)/.test(node.cssClasses ?? '')) {
            node.shape = 'rounded'
            node.cssClasses = `${node.cssClasses ?? ''} compact-decision`
          }
        }
        return withoutAmdDefine(() => algorithm.render(...args))
      },
    }
  },
}))

mermaid.registerLayoutLoaders(elkLayoutsWithoutAmdConflict)

export type MermaidTheme = 'dark' | 'default' | 'forest' | 'neutral'
export type FlowAlignment = 'left' | 'center' | 'right' | 'top' | 'bottom'
export type FlowOrder = 'auto' | 'down' | 'up'

function flowchartHeader(source: string) {
  const withoutComments = source.replace(/%%\{[\s\S]*?\}%%/g, '').replace(/^\s*%%[^\n]*$/gm, '')
  return withoutComments.match(/^\s*(?:---[\s\S]*?---\s*)?(?:graph|flowchart)\b(?:\s+(TB|TD|BT|LR|RL)\b)?/i)
}

export function isFlowchart(source: string) {
  return Boolean(flowchartHeader(source))
}

export function flowchartDirection(source: string): 'vertical' | 'horizontal' | null {
  const header = flowchartHeader(source)
  const direction = header?.[1]?.toUpperCase() ?? (header ? 'TB' : undefined)
  return direction === 'LR' ? 'horizontal' : direction === 'TB' || direction === 'TD' ? 'vertical' : null
}

export function isTopDownFlowchart(source: string) {
  return flowchartDirection(source) === 'vertical'
}

const documentThemeCss = `
  .node rect, .node polygon, .node path { rx: 20px; ry: 20px; }
  .node.compact-decision > rect { stroke-dasharray: 3 3; stroke-linecap: round; }
  .cluster rect { fill: #f6f6f6 !important; stroke: #dedede !important; stroke-width: 1px !important; }
  .cluster-label text { fill: #242424 !important; font-weight: 500; }
  .nodeLabel { font-weight: 600; }
  .edgePath .path { stroke: #9a9a9a; stroke-width: 1.5px; stroke-linecap: round; stroke-linejoin: round; }
  .arrowheadPath { fill: #9a9a9a; stroke: #9a9a9a; }
  .edgeLabel rect { fill: #ffffff; stroke: #d4e1ee; stroke-width: 1px; rx: 14px; ry: 14px; }
  .edgeLabel text { fill: #1765aa; font-weight: 700; }
`

// Dark theme labels and lines can cross explicitly light-colored subgraphs.
// A dark outline keeps them legible on both backgrounds without changing
// the document's node or subgraph colors.
const darkThemeCss = `
  .node rect, .node polygon, .node path { rx: 20px; ry: 20px; }
  .node.compact-decision > rect { stroke-dasharray: 3 3; stroke-linecap: round; }
  .edgeLabel text, .cluster-label text { paint-order: stroke; stroke: #111827; stroke-width: 3px; stroke-linejoin: round; }
  .edgePath .path { filter: drop-shadow(0 0 1px #111827); }
`

export function configureMermaid(theme: MermaidTheme, alignment: FlowAlignment = 'center', order: FlowOrder = 'auto') {
  mermaid.initialize({
    startOnLoad: false,
    // Mermaid normally appends its large "Syntax error in text" SVG to
    // document.body before rethrowing a parse error. Rendering is owned by
    // MermaidDiagram, so leave error reporting to its catch handler instead.
    suppressErrorRendering: true,
    theme,
    securityLevel: 'strict',
    fontFamily: 'Arial, Helvetica, sans-serif',
    themeCSS: theme === 'dark' ? darkThemeCss : documentThemeCss,
    themeVariables: theme === 'dark' ? undefined : {
      background: '#ffffff', clusterBkg: '#f6f6f6', clusterBorder: '#dedede', edgeLabelBackground: '#ffffff', lineColor: '#9a9a9a',
    },
    htmlLabels: false,
    layout: 'elk',
    elk: {
      // Keep every relation visually distinct; the layered algorithm then
      // minimises crossings instead of coalescing unrelated routes.
      mergeEdges: false,
      nodePlacementStrategy: alignment === 'center' ? 'NETWORK_SIMPLEX' : 'BRANDES_KOEPF',
      // ELK's traversal directions depend on the graph orientation.
      nodePlacementAlignment: alignment === 'left' ? 'RIGHTUP' : alignment === 'right' || alignment === 'bottom' ? 'LEFTUP' : alignment === 'top' ? 'RIGHTDOWN' : 'BALANCED',
      considerModelOrder: order === 'auto' ? 'NONE' : 'NODES_AND_EDGES',
      ...(order === 'up' ? { madReverseModelOrder: true } : {}),
    },
    flowchart: { defaultRenderer: 'elk', curve: 'rounded', nodeSpacing: 60, rankSpacing: 80, padding: 20, wrappingWidth: 300 },
  })
}

// Mermaid keeps configuration in a process-global singleton. Preview cards
// mount together on a Confluence page, so configuring and rendering them in
// parallel lets one card's alignment/order leak into another one.
let renderQueue: Promise<void> = Promise.resolve()

export function renderMermaid(id: string, source: string, theme: MermaidTheme, alignment: FlowAlignment = 'center', order: FlowOrder = 'auto') {
  const render = async () => {
    const direction = flowchartDirection(source)
    const applicable = alignment === 'center' || (direction === 'vertical' && (alignment === 'left' || alignment === 'right'))
      || (direction === 'horizontal' && (alignment === 'top' || alignment === 'bottom'))
    configureMermaid(theme, applicable ? alignment : 'center', isFlowchart(source) ? order : 'auto')
    // Mermaid's per-document themeCSS replaces the configured themeCSS.
    // Add our presentation rules to that directive so both remain available.
    const presentationCss = theme === 'dark' ? darkThemeCss : documentThemeCss
    const renderSource = source.replace(/(\b['"]?themeCSS['"]?\s*:\s*)(['"])([\s\S]*?)\2/, (_match, prefix: string, quote: string, css: string) =>
      `${prefix}${quote}${css} ${presentationCss.replace(/\s+/g, ' ').replace(/'/g, "\\'")}${quote}`)
    return mermaid.render(id, renderSource)
  }

  const result = renderQueue.then(render, render)
  // Keep the queue live after a malformed diagram fails to render; that error
  // still reaches the owning MermaidDiagram through `result`.
  renderQueue = result.then(() => undefined, () => undefined)
  return result
}
