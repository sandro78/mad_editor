(function () {
  var base = AJS.contextPath() + '/download/resources/ru.sandro.mad-editor-confluence/'
  var module = document.createElement('script')
  module.type = 'module'
  module.src = base + 'editor-preview-host.js'
  document.head.appendChild(module)
}())
