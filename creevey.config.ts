import { CreeveyConfig, type BaseCreeveyTestContext, type StoryInput } from 'creevey';
import { PlaywrightWebdriver } from 'creevey/playwright';

class DiagramWebdriver extends PlaywrightWebdriver {
  async switchStory(story: StoryInput, context: BaseCreeveyTestContext) {
    const result = await super.switchStory(story, context);
    if (story.title === 'Fixtures/Flowcharts') {
      await result.webdriver.waitForFunction((expectedTitle: string) => {
        const diagram = document.querySelector<HTMLElement>('.diagram-preview__svg');
        return Boolean(document.querySelector('.diagram-preview__title')?.textContent === expectedTitle
          && diagram?.querySelector('svg g.node') && diagram.style.width && diagram.style.height
          && !document.querySelector('.diagram-preview .rendering'));
      }, story.args.title, { timeout: 30000 });
    }
    return result;
  }
}

const config: CreeveyConfig = {
  webdriver: DiagramWebdriver,
  useDocker: false,

  // The URL where your Storybook is hosted
  storybookUrl: 'http://localhost:6006',

  // Define which browsers to use for testing
  browsers: {
    chromium: {
      // The browser type name which will be used by Playwright
      browserName: 'chromium',
      // Custom webdriver subclasses need an explicit local Playwright endpoint.
      gridUrl: 'creevey://chromium',
      // Default viewport dimensions
      viewport: { width: 1200, height: 800 },
      // Limit of retries for failed tests
      maxRetries: 2,
    },
  },
};

export default config;
