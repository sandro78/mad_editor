declare const AJS: any
declare const tinymce: any

const macroName = 'mad-editor'
const dialogId = 'mad-editor-confluence-dialog'
const resourceBase = `${AJS.contextPath()}/download/resources/ru.sandro.mad-editor-confluence/`
const encodedSourcePrefix = 'json:'

function encodeSource(source: string) {
  return encodedSourcePrefix + JSON.stringify(source)
}

function decodeSource(value: string) {
  if (!value.startsWith(encodedSourcePrefix)) return value
  const decoded = JSON.parse(value.slice(encodedSourcePrefix.length))
  return typeof decoded === 'string' ? decoded : ''
}

function withEditor(ready: () => void) {
  if (window.MadEditorConfluence) return ready()
  const module = document.createElement('script')
  module.type = 'module'
  module.src = `${resourceBase}editor.js`
  module.addEventListener('load', ready, { once: true })
  document.head.appendChild(module)
}

function openEditor(macro: { params?: Record<string, string>; body?: string } = {}) {
  if (!window.MadEditorConfluence) return withEditor(() => openEditor(macro))
  if (!document.querySelector(`#${dialogId}`)) {
    document.body.insertAdjacentHTML('beforeend', `
      <section id="${dialogId}" class="aui-dialog2 aui-dialog2-large" role="dialog" aria-modal="true" aria-labelledby="mad-editor-dialog-title" hidden>
        <header class="aui-dialog2-header"><h2 id="mad-editor-dialog-title" class="aui-dialog2-header-main">Mad Editor</h2></header>
        <div id="mad-editor-confluence-mount" class="aui-dialog2-content"></div>
      </section>`)
  }
  const dialog = AJS.dialog2(`#${dialogId}`)
  const mount = document.querySelector<HTMLElement>('#mad-editor-confluence-mount')
  if (!dialog || !mount) return

  dialog.show()
  const params = macro && macro.params ? macro.params : {}
  const storedSource = typeof params.source === 'string'
    ? params.source
    : (macro && typeof macro.body === 'string' ? macro.body : '')
  const savedSource = decodeSource(storedSource)

  window.MadEditorConfluence.open({
    source: savedSource,
    onSave(source) {
      tinymce.confluence.macrobrowser.macroBrowserComplete({
        name: macroName,
        params: { ...params, source: encodeSource(source) },
        body: source,
      })
      dialog.hide()
    },
  })
}

AJS.toInit(() => {
  AJS.MacroBrowser.setMacroJsOverride(macroName, { opener: openEditor })
})
