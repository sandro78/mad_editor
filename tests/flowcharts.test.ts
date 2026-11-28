// @vitest-environment jsdom
import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import mermaid from 'mermaid'
import { flowchartDirection, isTopDownFlowchart, renderMermaid } from '../src/mermaid/config'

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
  it('enables alignment only for top-down flowcharts', () => {
    expect(isTopDownFlowchart('%% comment\nflowchart TD\n A --> B')).toBe(true)
    expect(isTopDownFlowchart('graph TB\n A --> B')).toBe(true)
    expect(isTopDownFlowchart('flowchart LR\n A --> B')).toBe(false)
    expect(isTopDownFlowchart('sequenceDiagram\n A->>B: hello')).toBe(false)
    expect(flowchartDirection('%% comment\nflowchart LR\n A --> B')).toBe('horizontal')
    expect(flowchartDirection('graph TB\n A --> B')).toBe('vertical')
    expect(flowchartDirection('sequenceDiagram\n A->>B: hello')).toBeNull()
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
