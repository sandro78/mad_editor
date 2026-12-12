// @vitest-environment jsdom
import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { beforeAll, beforeEach, describe, expect, it } from 'vitest'
import mermaid from 'mermaid'
import { flowchartDirection, isFlowchart, isTopDownFlowchart, renderMermaid } from '../src/mermaid/config'

const fixturesDirectory = join(process.cwd(), 'tests/fixtures/flowchart')
const fixtureFiles = (await readdir(fixturesDirectory))
  .filter((file) => file.endsWith('.mmd'))
  .filter((file) => file !== 'test_flowchart5.mmd')
  .sort()

function stableSvg(svg: string) {
  return svg
    .replace(/mermaid-(?:preview|test)-\d+/g, 'mermaid-id')
    .replace(/\s+/g, ' ')
    .replace(/> </g, '><')
}

beforeAll(() => {
  Object.defineProperty(SVGElement.prototype, 'getComputedTextLength', {
    configurable: true,
    value() { return (this.textContent?.length ?? 0) * 8 },
  })
  Object.defineProperty(SVGElement.prototype, 'getBBox', {
    configurable: true,
    value() { return { x: 0, y: 0, width: (this.textContent?.length ?? 0) * 8, height: 20 } },
  })
})

beforeEach(() => {
  mermaid.mermaidAPI.globalReset()
  mermaid.initialize({
    startOnLoad: false,
    securityLevel: 'strict',
    htmlLabels: false,
    layout: 'elk',
    elk: {
      mergeEdges: false,
      nodePlacementStrategy: 'NETWORK_SIMPLEX',
      nodePlacementAlignment: 'BALANCED',
      considerModelOrder: 'NONE',
    },
    flowchart: { defaultRenderer: 'elk', curve: 'rounded', nodeSpacing: 60, rankSpacing: 80, padding: 20, wrappingWidth: 300 },
  })
})

describe('flowchart SVG regressions', () => {
  it('keeps dark-theme labels readable over explicitly light subgraphs', async () => {
    const source = `%%{init: {
  'themeCSS': '.edgeLabel { background-color: transparent !important; }'
}}%%
flowchart TD
  subgraph group[Light group]
    A -->|Connection| B
  end
  style group fill:#f8fbff,stroke:#1a73e8,color:#1a73e8
  classDef custom fill:#d1f0d3,color:#000
  class A custom`
    const { svg } = await renderMermaid('mermaid-test-dark-contrast', source, 'dark')
    const doc = new DOMParser().parseFromString(svg, 'image/svg+xml')
    const css = doc.querySelector('style')?.textContent ?? ''
    expect(css).toContain('paint-order:stroke')
    expect(css).toContain('rx:20px')
    expect(doc.querySelector('.cluster rect')?.getAttribute('style')).toContain('fill:#f8fbff')
    expect(doc.querySelector('.node.custom rect')?.getAttribute('style')).toContain('fill:#d1f0d3')
  })

  it('enables alignment only for top-down flowcharts', () => {
    expect(isTopDownFlowchart('%% comment\nflowchart TD\n A --> B')).toBe(true)
    expect(isTopDownFlowchart('graph TB\n A --> B')).toBe(true)
    expect(isTopDownFlowchart('flowchart LR\n A --> B')).toBe(false)
    expect(isTopDownFlowchart('sequenceDiagram\n A->>B: hello')).toBe(false)
    expect(flowchartDirection('%% comment\nflowchart LR\n A --> B')).toBe('horizontal')
    expect(flowchartDirection("%%{init: {\n 'flowchart': {'curve': 'linear'}\n}}%%\nflowchart TD\n A --> B")).toBe('vertical')
    expect(flowchartDirection('graph TB\n A --> B')).toBe('vertical')
    expect(flowchartDirection('sequenceDiagram\n A->>B: hello')).toBeNull()
    expect(isFlowchart('flowchart RL\n A --> B')).toBe(true)
    expect(isFlowchart('graph BT\n A --> B')).toBe(true)
    expect(isFlowchart('flowchart\n A --> B')).toBe(true)
    expect(isFlowchart('sequenceDiagram\n A->>B: hello')).toBe(false)
  })

  it('does not append Mermaid\'s syntax-error illustration to the DOM', async () => {
    await expect(renderMermaid('mermaid-invalid', 'flowchart TD\n  A -->')).rejects.toThrow()
    expect(document.body.textContent).not.toContain('Syntax error in text')
    expect(document.body.querySelector('#dmermaid-invalid')).toBeNull()
  })

  it.each(fixtureFiles)('matches the approved SVG for flowcharts/%s', async (fixtureFile) => {
    const source = await readFile(join(fixturesDirectory, fixtureFile), 'utf8')
    const result = await mermaid.render(`mermaid-test-${fixtureFile.replace(/\W/g, '-')}`, source)
    expect(stableSvg(result.svg)).toMatchSnapshot()
  })

  it('renders the lock-file decisions as dotted rounded blocks', async () => {
    const source = await readFile(join(fixturesDirectory, 'test_flowchart5.mmd'), 'utf8')
    const result = await renderMermaid('mermaid-test-flowchart5-decisions', source, 'neutral')
    const documentSvg = new DOMParser().parseFromString(result.svg, 'image/svg+xml')
    const decisions = [...documentSvg.querySelectorAll('g.node.decision')]

    expect(decisions).toHaveLength(3)
    decisions.forEach((decision) => {
      expect(decision.querySelector('polygon')).toBeNull()
      expect(decision.classList.contains('compact-decision')).toBe(true)
      expect(decision.querySelector('rect')).not.toBeNull()
    })
    expect(documentSvg.querySelector('style')?.textContent).toContain('stroke-dasharray:3 3')
  })

  it('can place the first branch on the left by preferring source order', async () => {
    const source = await readFile(join(fixturesDirectory, 'test_flowchart5.mmd'), 'utf8')
    const result = await renderMermaid('mermaid-test-source-order', source, 'neutral', 'center', 'down')
    const doc = new DOMParser().parseFromString(result.svg, 'image/svg+xml')
    const position = (id: string) => doc.querySelector(`g.node[id*="-flowchart-${id}-"]`)?.getAttribute('transform')?.match(/-?[\d.]+/g)?.map(Number)
    const start = position('START')!, check = position('CHECK')!, boot = position('BOOT')!
    expect(start[0]).toBeLessThan(check[0])
    expect(boot[1]).toBeGreaterThan(check[1])
    expect(doc.querySelectorAll('path[data-id]')).toHaveLength(15)
  })

  it.each(['test_flowchart5.mmd', 'test_flowchart7.mmd'])('reverses model order without losing connections in %s', async (fixture) => {
    const source = await readFile(join(fixturesDirectory, fixture), 'utf8')
    const results = []
    for (const order of ['down', 'up'] as const) {
      const { svg } = await renderMermaid(`mermaid-test-order-${order}`, source, 'neutral', 'center', order)
      const doc = new DOMParser().parseFromString(svg, 'image/svg+xml')
      const edges = [...doc.querySelectorAll('path[data-id]')].map((path) => path.getAttribute('data-id')).sort()
      const nodes = [...doc.querySelectorAll('g.node')].map((node) => [node.id.match(/-flowchart-(.+)-\d+$/)?.[1], node.getAttribute('transform')]).sort(([a], [b]) => String(a).localeCompare(String(b)))
      results.push({ edges, nodes })
    }
    expect(results[0].edges).toEqual(results[1].edges)
    expect(results[0].nodes.map(([id]) => id)).toEqual(results[1].nodes.map(([id]) => id))
    expect(results[0].nodes).not.toEqual(results[1].nodes)
  })

  it('lays out LR flowcharts in all three vertical alignments without dropping edges', async () => {
    const source = await readFile(join(fixturesDirectory, 'test_flowchart7.mmd'), 'utf8')
    const results = []
    for (const alignment of ['top', 'center', 'bottom'] as const) {
      const { svg } = await renderMermaid(`mermaid-test-lr-${alignment}`, source, 'neutral', alignment)
      const doc = new DOMParser().parseFromString(svg, 'image/svg+xml')
      const node = doc.querySelector('g.node[id*="-flowchart-PU-"]')
      const coordinates = node?.getAttribute('transform')?.match(/-?[\d.]+/g)?.map(Number)
      expect(coordinates).toHaveLength(2)
      results.push({ y: coordinates![1], edges: doc.querySelectorAll('path[data-id]').length })
    }
    expect(results.map(({ edges }) => edges)).toEqual([29, 29, 29])
    expect(results[0].y).toBeLessThan(results[2].y)
  })
})
