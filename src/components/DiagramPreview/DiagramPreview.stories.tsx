import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, waitFor } from 'storybook/test'
import { DiagramPreview } from './DiagramPreview'
import type { FlowAlignment, FlowOrder } from '../../mermaid/config'

const fixtures = import.meta.glob('../../../tests/fixtures/flowchart/*.mmd', {
  eager: true,
  query: '?raw',
  import: 'default',
}) as Record<string, string>

const entries = Object.entries(fixtures)
  .map(([path, source]) => ({ name: path.split('/').pop() ?? path, source }))
  .sort((left, right) => left.name.localeCompare(right.name))

const meta = {
  title: 'Fixtures/Flowcharts',
  component: DiagramPreview,
  parameters: {
    controls: { exclude: ['source'] },
  },
  play: async ({ canvasElement }) => {
    await document.fonts.ready
    await waitFor(() => {
      const diagram = canvasElement.querySelector<HTMLElement>('.diagram-preview__svg')
      expect(diagram?.querySelector('svg g.node')).toBeTruthy()
      expect(canvasElement.querySelector('.rendering')).toBeNull()
      expect(diagram?.style.width).toBeTruthy()
      expect(diagram?.style.height).toBeTruthy()
    }, { container: canvasElement, timeout: 30000 })
  },
} satisfies Meta<typeof DiagramPreview>

export default meta
type Story = StoryObj<typeof meta>

function fixtureStory(number: number, alignment: FlowAlignment): Story {
  const name = `test_flowchart${number}.mmd`
  const source = entries.find((entry) => entry.name === name)?.source ?? ''
  return { args: { title: `${name} — ${alignment}`, source, alignment } }
}

function orderStory(number: number, order: Exclude<FlowOrder, 'auto'>): Story {
  const story = fixtureStory(number, 'center')
  return { ...story, args: { ...story.args, title: `test_flowchart${number}.mmd — order ${order}`, order } }
}

export const TestFlowchart1: Story = { ...fixtureStory(1, 'center'), name: 'Test Flowchart 1 Center' }
export const TestFlowchart1Left: Story = fixtureStory(1, 'left')
export const TestFlowchart1Right: Story = fixtureStory(1, 'right')
export const TestFlowchart1OrderDown: Story = orderStory(1, 'down')
export const TestFlowchart1OrderUp: Story = orderStory(1, 'up')
export const TestFlowchart2: Story = { ...fixtureStory(2, 'center'), name: 'Test Flowchart 2 Center' }
export const TestFlowchart2Left: Story = fixtureStory(2, 'left')
export const TestFlowchart2Right: Story = fixtureStory(2, 'right')
export const TestFlowchart2OrderDown: Story = orderStory(2, 'down')
export const TestFlowchart2OrderUp: Story = orderStory(2, 'up')
export const TestFlowchart3: Story = { ...fixtureStory(3, 'center'), name: 'Test Flowchart 3 Center' }
export const TestFlowchart3Left: Story = fixtureStory(3, 'left')
export const TestFlowchart3Right: Story = fixtureStory(3, 'right')
export const TestFlowchart3OrderDown: Story = orderStory(3, 'down')
export const TestFlowchart3OrderUp: Story = orderStory(3, 'up')
export const TestFlowchart4: Story = { ...fixtureStory(4, 'center'), name: 'Test Flowchart 4 Center' }
export const TestFlowchart4Left: Story = fixtureStory(4, 'left')
export const TestFlowchart4Right: Story = fixtureStory(4, 'right')
export const TestFlowchart4OrderDown: Story = orderStory(4, 'down')
export const TestFlowchart4OrderUp: Story = orderStory(4, 'up')
export const TestFlowchart5: Story = { ...fixtureStory(5, 'center'), name: 'Test Flowchart 5 Center' }
export const TestFlowchart5Left: Story = fixtureStory(5, 'left')
export const TestFlowchart5Right: Story = fixtureStory(5, 'right')
export const TestFlowchart5OrderDown: Story = { ...fixtureStory(5, 'center'), name: 'Test Flowchart 5 Order Down', args: { ...fixtureStory(5, 'center').args, title: 'test_flowchart5.mmd — order down', order: 'down' } }
export const TestFlowchart5OrderUp: Story = orderStory(5, 'up')
export const TestFlowchart6: Story = { ...fixtureStory(6, 'center'), name: 'Test Flowchart 6 Center' }
export const TestFlowchart6Left: Story = fixtureStory(6, 'left')
export const TestFlowchart6Right: Story = fixtureStory(6, 'right')
export const TestFlowchart6OrderDown: Story = orderStory(6, 'down')
export const TestFlowchart6OrderUp: Story = orderStory(6, 'up')
export const TestFlowchart7: Story = { ...fixtureStory(7, 'center'), name: 'Test Flowchart 7 Center' }
export const TestFlowchart7Top: Story = fixtureStory(7, 'top')
export const TestFlowchart7Bottom: Story = fixtureStory(7, 'bottom')
export const TestFlowchart7OrderDown: Story = orderStory(7, 'down')
export const TestFlowchart7OrderUp: Story = orderStory(7, 'up')
export const TestFlowchart8: Story = { ...fixtureStory(8, 'center'), name: 'Test Flowchart 8 Center' }
export const TestFlowchart8Left: Story = fixtureStory(8, 'left')
export const TestFlowchart8Right: Story = fixtureStory(8, 'right')
export const TestFlowchart8OrderDown: Story = orderStory(8, 'down')
export const TestFlowchart8OrderUp: Story = orderStory(8, 'up')
