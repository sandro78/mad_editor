(() => {
  const AJS = (window as any).AJS
  const tinymce = (window as any).tinymce
  const previews = new Map<HTMLElement, { frame: HTMLIFrameElement; value: string }>()
  let observedDocument: Document | undefined
  let observer: MutationObserver | undefined
  let queued = false

  // Confluence escapes backslashes and pipes in data-macro-parameters.
  function parameters(serialized: string): Record<string, string> {
    const parts: string[] = []
    let part = ''
    for (let i = 0; i < serialized.length; i++) {
      const char = serialized[i]
      if (char === '\\' && i + 1 < serialized.length) part += serialized[++i]
      else if (char === '|') { parts.push(part); part = '' }
      else part += char
    }
    parts.push(part)
    const result: Record<string, string> = {}
    for (const item of parts) {
      const separator = item.indexOf('=')
      if (separator >= 0) result[item.slice(0, separator)] = item.slice(separator + 1)
    }
    return result
  }

  function decode(value: string): string {
    if (!value.startsWith('json:')) return value
    try {
      const parsed = JSON.parse(value.slice(5))
      return typeof parsed === 'string' ? parsed : ''
    } catch { return '' }
  }

  function schedule() {
    if (!queued) { queued = true; requestAnimationFrame(update) }
  }

  function update() {
    queued = false
    const editor = AJS.Rte?.getEditor?.()
    const doc: Document | undefined = editor?.getDoc?.()
    const editorFrame: HTMLIFrameElement | null = editor?.getContentAreaContainer?.()?.querySelector('iframe') ?? null
    if (!doc || !editorFrame) return
    if (doc !== observedDocument) {
      observer?.disconnect()
      previews.forEach(({ frame }) => frame.remove())
      previews.clear()
      observedDocument = doc
      const style = doc.createElement('style')
      style.textContent = 'table.wysiwyg-macro[data-macro-name="mad-editor"] { height: 600px !important; }'
      doc.head.appendChild(style)
      observer = new MutationObserver(schedule)
      observer.observe(doc.body, { childList: true, subtree: true, attributes: true, characterData: true })
      doc.addEventListener('scroll', schedule, true)
    }
    const tables = Array.from(doc.querySelectorAll<HTMLElement>('table.wysiwyg-macro[data-macro-name="mad-editor"]'))
    previews.forEach(({ frame }, table) => {
      if (!tables.includes(table)) { frame.remove(); previews.delete(table) }
    })
    const outer = editorFrame.getBoundingClientRect()
    for (const table of tables) {
      const params = parameters(table.dataset.macroParameters ?? '')
      const source = params.source === undefined ? (table.querySelector('pre')?.textContent ?? '') : decode(params.source)
      const values = [source, decode(params.title ?? ''), params.alignment ?? 'center', params.order ?? 'auto']
      const value = JSON.stringify(values)
      let preview = previews.get(table)
      if (!preview) {
        const frame = document.createElement('iframe')
        frame.title = 'Edit Mad Editor diagram'
        frame.style.cssText = 'position:fixed;border:0;z-index:0;background:white;'
        document.body.appendChild(frame)
        preview = { frame, value: '' }
        previews.set(table, preview)
      }
      if (preview.value !== value) {
        preview.value = value
        const payload = btoa(Array.from(new TextEncoder().encode(values.join('\0')), (byte) => String.fromCharCode(byte)).join('')).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
        preview.frame.src = `${AJS.contextPath()}/download/resources/ru.sandro.mad-editor-confluence/editor-placeholder.html#${payload}`
      }
      const rect = table.getBoundingClientRect()
      const top = Math.max(outer.top, outer.top + rect.top)
      const bottom = Math.min(outer.bottom, outer.top + rect.bottom)
      const left = Math.max(outer.left, outer.left + rect.left)
      const right = Math.min(outer.right, outer.left + rect.right)
      // Keep off-screen previews laid out while Mermaid measures their SVG.
      // display:none gives Mermaid zero-sized geometry during its initial render.
      preview.frame.style.visibility = bottom > top && right > left ? 'visible' : 'hidden'
      // Keep the iframe at the full macro size when it scrolls out of view.
      // Shrinking it to the intersection triggers the preview's ResizeObserver
      // and repeatedly rescales the diagram while the user scrolls.
      Object.assign(preview.frame.style, {
        top: `${outer.top + rect.top}px`,
        left: `${outer.left + rect.left}px`,
        width: `${rect.width}px`,
        height: `${rect.height}px`,
        clipPath: `inset(${Math.max(0, top - outer.top - rect.top)}px ${Math.max(0, outer.left + rect.right - right)}px ${Math.max(0, outer.top + rect.bottom - bottom)}px ${Math.max(0, left - outer.left - rect.left)}px)`,
      })
    }
  }

  window.addEventListener('message', (event) => {
    if (event.origin !== window.location.origin) return
    previews.forEach(({ frame }, table) => {
      if (frame.contentWindow !== event.source) return
      const editor = AJS.Rte?.getEditor?.()
      if (event.data?.type === 'mad-editor:scroll-preview') {
        const dx = Number(event.data.deltaX)
        const dy = Number(event.data.deltaY)
        if (!Number.isFinite(dx) || !Number.isFinite(dy)) return
        const doc: Document | undefined = editor?.getDoc?.()
        const editorFrame: HTMLIFrameElement | null = editor?.getContentAreaContainer?.()?.querySelector('iframe') ?? null
        if (!doc || !editorFrame) return
        const frameRect = editorFrame.getBoundingClientRect()
        const previewRect = frame.getBoundingClientRect()
        let node: Element | null = doc.elementFromPoint(previewRect.left + Number(event.data.x) - frameRect.left, previewRect.top + Number(event.data.y) - frameRect.top)
        const candidates: Element[] = []
        while (node) { candidates.push(node); node = node.parentElement }
        if (doc.scrollingElement) candidates.push(doc.scrollingElement)
        node = editorFrame
        while (node) { candidates.push(node); node = node.parentElement }
        if (document.scrollingElement) candidates.push(document.scrollingElement)
        for (const candidate of candidates) {
          const view = candidate.ownerDocument.defaultView
          const style = view?.getComputedStyle(candidate)
          const root = candidate === candidate.ownerDocument.scrollingElement
          const canY = (root || /auto|scroll|overlay/.test(style?.overflowY ?? '')) && ((dy > 0 && candidate.scrollTop + candidate.clientHeight < candidate.scrollHeight - 1) || (dy < 0 && candidate.scrollTop > 0))
          const canX = (root || /auto|scroll|overlay/.test(style?.overflowX ?? '')) && ((dx > 0 && candidate.scrollLeft + candidate.clientWidth < candidate.scrollWidth - 1) || (dx < 0 && candidate.scrollLeft > 0))
          if (canX || canY) { candidate.scrollBy({ left: dx, top: dy, behavior: 'instant' }); return }
        }
        return
      }
      if (event.data?.type !== 'mad-editor:edit-preview') return
      editor?.focus()
      editor?.selection?.select(table)
      tinymce.confluence.macrobrowser.editMacro(table)
    })
  })
  window.addEventListener('scroll', schedule, true)
  window.addEventListener('resize', schedule)
  AJS.toInit(() => { schedule(); window.setInterval(schedule, 1000) })
})()
