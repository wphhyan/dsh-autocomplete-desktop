// DSH loads one browser script. Inline only flat, named local modules.
// Each module keeps a private scope. No runtime loader or external bundler.
import { readFileSync, writeFileSync } from 'node:fs'
import { Script } from 'node:vm'

const path = file => new URL('../' + file, import.meta.url)
const read = file => readFileSync(path(file), 'utf8').replaceAll('\r\n', '\n')
const entry = read('client/main.js')
const body = entry.replace(/^import \{ ([\w, ]+) \} from '\.\/([\w-]+\.js)'$/gm, (_, names, file) => {
  const source = read('client/' + file)
  const declared = new Set()
  const code = source.replace(/^export (const|function) (\w+)/gm, (_, kind, name) => {
    declared.add(name)
    return kind + ' ' + name
  })
  for (const name of names.split(', ')) {
    if (!declared.has(name)) throw new Error(file + ' does not export ' + name)
  }
  return '// client/' + file + '\nconst { ' + names + ' } = (() => {\n' +
    code + 'return { ' + names + ' }\n})()\n'
})
const output = '// Generated from client/main.js by npm run build:client.\n;(() => {\n' +
  "'use strict'\n" + body + '\n})()\n'
new Script(output, { filename: 'client.js' })
if (process.argv.includes('--check')) {
  if (output !== read('client.js')) throw new Error('Stale client.js. Run npm run build:client.')
} else {
  writeFileSync(path('client.js'), output)
}
