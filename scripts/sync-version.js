import { readFileSync, writeFileSync } from 'node:fs'

const root = new URL('../', import.meta.url)
const { version } = JSON.parse(readFileSync(new URL('package.json', root), 'utf8'))
if (typeof version !== 'string' || !/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/.test(version)) {
  throw new Error('Invalid package.json version')
}

for (const [path, pattern] of [
  ['confluence-plugin/pom.xml', /(<artifactId>mad-editor-confluence<\/artifactId>\s*<version>)[^<]+(<\/version>)/],
  ['confluence-plugin/src/main/resources/atlassian-plugin.xml', /(<plugin-info>[^]*?<version>)[^<]+(<\/version>)/],
]) {
  const file = new URL(path, root)
  const source = readFileSync(file, 'utf8')
  if (!pattern.test(source)) throw new Error(`Could not find version in ${path}`)
  const updated = source.replace(pattern, (_match, start, end) => `${start}${version}${end}`)
  if (updated !== source) writeFileSync(file, updated)
}
