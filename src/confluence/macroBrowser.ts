declare const AJS: any
declare const tinymce: any

const macroName = 'mad-editor'
const dialogId = 'mad-editor-confluence-dialog'
const resourceBase = `${AJS.contextPath()}/download/resources/ru.sandro.mad-editor-confluence/`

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
  window.MadEditorConfluence.open({
    source: macro.body || '',
    onSave(source) {
      tinymce.confluence.macrobrowser.macroBrowserComplete({
        name: macroName,
        params: macro.params || {},
        body: source,
      })
      dialog.hide()
    },
  })
}

AJS.toInit(() => {
  AJS.MacroBrowser.setMacroJsOverride(macroName, { opener: openEditor })
})
