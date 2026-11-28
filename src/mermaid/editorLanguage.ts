import * as monaco from 'monaco-editor/editor/editor.api.js'

// Mermaid has several node shapes; their contents are labels, not identifiers.
monaco.languages.register({ id: 'mermaid' })
monaco.languages.setMonarchTokensProvider('mermaid', {
  tokenizer: {
    root: [
      [/%%.*$/, 'comment'],
      [/\b(?:flowchart|graph|subgraph|end|direction|classDef|class|style|linkStyle|click)\b/, 'keyword'],
      [/\b(?:TB|TD|BT|RL|LR)\b/, 'keyword'],
      [/\[\[[^\]]*\]\]|\(\([^)]*\)\)|\(\[[^\]]*\]\)|\[\([^)]*\)\]|\{\{[^}]*\}\}/, 'label'],
      [/\[[^\]]*\]|\([^)]*\)|\{[^}]*\}|\|[^|]*\|/, 'label'],
      [/"[^"\n]*"/, 'label'],
      [/(?:<)?(?:--|==|\.\.)(?:[-=.]*)(?:>|o|x)?/, 'operator'],
      [/[a-zA-Z_]\w*(?:-\w+)*/, 'identifier'],
    ],
  },
})
monaco.editor.defineTheme('mermaid-dark', {
  base: 'vs-dark',
  inherit: true,
  rules: [
    { token: 'identifier', foreground: '9CDCFE' },
    { token: 'label', foreground: 'CE9178' },
    { token: 'keyword', foreground: 'C586C0' },
    { token: 'operator', foreground: 'D4D4D4' },
  ],
  colors: {},
})
