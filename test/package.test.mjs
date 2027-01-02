import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, realpathSync, rmSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { runInNewContext } from 'node:vm'
import semver from 'semver'
import { parse } from 'yaml'

const root = fileURLToPath(new URL('../', import.meta.url))
const source = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))

// Match DSH's version gate, including prereleases of later 0.3.x patches.
// These are range probes, not claims of runtime support for future versions.
function checkEngines(range) {
  const supported = ['0.3.0-rc.5', '0.3.0', '0.3.1-beta.1', '0.3.1', '0.4.0-rc.1', '0.4.0-rc.2']
  const excluded = ['0.2.9', '0.3.0-rc.4', '0.4.0-rc.0', '0.4.0-rc.3', '0.4.0', '0.4.1', '1.0.0']
  for (const version of [...supported, ...excluded]) {
    assert.equal(semver.satisfies(version, range, { includePrerelease: true }),
      supported.includes(version), `DSH ${version} against engines.dsh ${range}`)
  }
}

async function smokeHost(entry, row) {
  const host = await import(pathToFileURL(entry))
  assert.equal(host.name, row.id)
  assert.deepEqual(host.inject, ['llm', 'webServer'])
  const routes = new Map()
  const handlers = new Map()
  const dispose = host.apply({
    llm: {},
    on(event, handler) {
      handlers.set(event, handler)
      return () => handlers.delete(event)
    },
    webServer: {
      register({ path, handler }) {
        routes.set(path, handler)
        return () => routes.delete(path)
      },
    },
  }, { ...row.config, configFile: false, statsFile: false })
  try {
    assert.equal(typeof handlers.get('session/event'), 'function')
    let status
    await routes.get('/composer-autocomplete/status')({ method: 'GET' }, {
      writeHead(code) { assert.equal(code, 200) },
      end(body) { status = JSON.parse(body) },
    })
    assert.equal(status.enabled, false)
    assert.equal(status.config.configPersistent, false)
    assert.equal(status.config.statsPersistent, false)
  } finally {
    dispose()
  }
  assert.equal(routes.size, 0)
  assert.equal(handlers.size, 0)
}

function smokeClient(entry, name) {
  let definition
  const window = { __ModuleLoader__: { load(def) { definition = def } } }
  runInNewContext(readFileSync(entry, 'utf8'), { window }, { filename: entry })
  assert.equal(definition.id, name)
  const client = definition.factory((id) => {
    assert.equal(id, 'react')
    return {}
  })
  assert.deepEqual([...client.inject], ['slots', 'locale'])
  assert.equal(typeof client.apply, 'function')
}

async function checkPackage(dir) {
  const args = ['pack', '--json', '--offline', '--ignore-scripts', '--pack-destination', dir, '--cache', join(dir, 'cache')]
  // Under npm run, use the same npm CLI even when the platform uses npm.cmd.
  const [command, ...prefix] = process.env.npm_execpath ? [process.execPath, process.env.npm_execpath] : ['npm']
  const output = execFileSync(command, [...prefix, ...args], { cwd: root, encoding: 'utf8' })
  // npm 12 keys records by package name, older versions return an array.
  const [pack] = Object.values(JSON.parse(output))
  execFileSync('tar', ['-xzf', join(dir, pack.filename), '-C', dir])
  const pkg = join(dir, 'package')
  const read = (file) => readFileSync(join(pkg, file), 'utf8')
  const manifest = JSON.parse(read('package.json'))
  const { name, version, dsh } = manifest
  assert.equal(name, source.name)
  assert.equal(name, pack.name)
  assert.equal(version, source.version)
  assert.equal(version, pack.version)
  assert.equal(semver.valid(version), version)
  assert.equal(read('CHANGELOG.md').match(/^## \[([^\]]+)\]/m)?.[1], version, 'latest changelog entry')
  assert.equal(manifest.type, 'module')
  assert.ok(manifest.keywords.includes('dsh-plugin'))
  for (const file of ['LICENSE', 'README.md', 'README.en.md', 'docs/INSTALL.md']) {
    const content = read(file)
    assert.ok(content.trim(), file)
    if (file.endsWith('.md')) {
      assert.ok(content.includes('dsh plugin --profile desktop add ' + name), file)
      assert.ok(!content.includes('dsh plugin add ' + name), file)
    }
  }
  for (const field of ['dependencies', 'optionalDependencies', 'peerDependencies']) {
    assert.deepEqual(Object.keys(manifest[field] ?? {}), [], `unexpected runtime ${field}`)
  }
  assert.ok(!pack.files.some(({ path }) => /^(?:node_modules|test|scripts|client)\//.test(path)), 'bundled dependencies or tests')
  for (const hook of ['preinstall', 'install', 'postinstall', 'prepare', 'prepack', 'postpack', 'prepublishOnly', 'publish', 'postpublish', 'preversion', 'version', 'postversion']) {
    assert.equal(manifest.scripts?.[hook], undefined, `unexpected npm lifecycle hook ${hook}`)
  }
  assert.ok(!pack.files.some(({ path }) => path.startsWith('assets/screenshot-') || path === 'screenshots.json' || path.startsWith('.github/')), 'screenshots and workflow files stay out of the npm package')
  checkEngines(manifest.engines.dsh)

  // Exercise Node's export map from inside the extracted package, including
  // the wildcard for both localized metadata files.
  const require = createRequire(join(pkg, 'package.json'))
  function exported(suffix, file) {
    const resolved = require.resolve(name + suffix)
    assert.equal(resolved, join(pkg, file))
    return resolved
  }
  exported('/package.json', 'package.json')
  assert.equal(manifest.icon, './icon.svg')
  assert.match(readFileSync(exported('/icon', 'icon.svg'), 'utf8'), /<svg\b[^>]*>[\s\S]+<\/svg>/)
  const png = readFileSync(join(pkg, 'assets/icon-180.png'))
  assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a')
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [180, 180])
  for (const lang of ['zh', 'en']) {
    const file = `locale/${lang}.json`
    exported('/' + file, file)
    const { meta } = JSON.parse(read(file))
    if (lang === 'zh') assert.equal(meta.title, '自动补全')
    if (lang === 'en') assert.equal(meta.title, 'Autocomplete')
    assert.ok(meta.title.trim() && meta.description.trim(), file)
    assert.match(meta.title, lang === 'zh' ? /\p{Script=Han}/u : /[A-Za-z]/, file)
    assert.equal(meta.detail, `docs/DETAIL.${lang}.md`)
    assert.ok(read(meta.detail).trim(), meta.detail)
  }

  assert.equal(dsh.bundle.patch, './cordis.patch.yml')
  const patch = parse(read(dsh.bundle.patch))
  assert.equal(patch.length, 1)
  assert.equal(patch[0].insert.length, 1)
  const [row] = patch[0].insert
  assert.equal(row.name, name)
  assert.ok(row.config && typeof row.config === 'object' && !Array.isArray(row.config), 'bundle host configuration')
  assert.equal(dsh.client.platform, 'web')
  assert.equal(dsh.client.immediately, true)
  assert.deepEqual(dsh.client.inject, ['@deepseek-ai/dsh-client-locale', '@deepseek-ai/dsh-client-ui-conversation'])
  await smokeHost(exported('', 'index.js'), row)
  smokeClient(exported('/client', 'client.js'), name)
  console.log(`Packed ${name}@${version} (${pack.files.length} files), Host + Client, DSH ${manifest.engines.dsh}: OK`)
}

const dir = realpathSync(mkdtempSync(join(tmpdir(), 'dsh-autocomplete-pack-')))
try {
  await checkPackage(dir)
} finally {
  rmSync(dir, { recursive: true, force: true })
}
