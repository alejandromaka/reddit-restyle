// Builds the restyle as a Safari Web Extension, in dist/safari-extension/:
// manifest.json, src/main.ts bundled as content.js (a content script Safari
// runs at document start, carrying src/styles/index.css, its @imports
// bundled and nesting flattened for iOS 16, which it adds to the page
// itself), and src/blocker.json as its network rules. scripts/safari.sh
// wraps it in an Xcode project on a Mac. The extension runs only what's
// bundled into it: nothing is fetched or updated from anywhere.
//
// --watch rebuilds it on every change (the rules: on a restart).
import { context, build } from 'esbuild';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { watch } from 'node:fs';

const NAME = 'Reddit Restyle';
const DIR = 'dist/safari-extension';
const { version: VERSION } = JSON.parse(await readFile('package.json', 'utf8'));
const ICON_SIZES = [48, 96, 128, 256, 512];

// Only when it changed, and whole (written beside it, then renamed over it)
async function write(path, content) {
  // Not there yet is the only failure that's expected: any other one stops the build
  const current = await readFile(path).catch((error) => {
    if (error.code === 'ENOENT') return null;
    throw error;
  });
  if (current && Buffer.from(content).equals(current)) return;
  await writeFile(`${path}.tmp`, content);
  await rename(`${path}.tmp`, path);
}

// The page's stylesheet, for the script to add
async function pageCss() {
  const result = await build({
    entryPoints: ['src/styles/index.css'],
    bundle: true,
    minify: true,
    target: 'safari16',
    charset: 'utf8',
    write: false,
    logLevel: 'warning',
  });
  return result.outputFiles[0].text.trim();
}

// What the build puts into the script: its stylesheet
const defines = async () => ({ __CSS__: JSON.stringify(await pageCss()) });

const options = {
  entryPoints: ['src/main.ts'],
  bundle: true,
  format: 'iife',
  target: 'safari16',  // the iPhone mini's iOS 16
  charset: 'utf8',
  legalComments: 'none',
  write: false,
  logLevel: 'warning',
  define: await defines(),
};

// Manifest V3: a content script, network rules, and a background page that
// fetches reddit.com's report form (no popup, nothing stored but what the page
// keeps in old.reddit.com's localStorage)
async function writeExtension() {
  await mkdir(`${DIR}/icons`, { recursive: true });
  const manifest = {
    manifest_version: 3,
    name: NAME,
    version: VERSION,
    description: 'old.reddit.com rebuilt for the iPhone mini.',
    icons: Object.fromEntries(ICON_SIZES.map((size) => [size, `icons/${size}.png`])),
    content_scripts: [{
      matches: ['*://old.reddit.com/*'],
      js: ['content.js'],
      run_at: 'document_start',
      all_frames: false,
    }],
    background: { service_worker: 'background.js' },
    permissions: ['declarativeNetRequest'],
    host_permissions: ['*://www.reddit.com/*'],
    declarative_net_request: { rule_resources: [{ id: 'blocker', enabled: true, path: 'rules.json' }] },
  };
  // declarativeNetRequest's rules need an id each
  const rules = JSON.parse(await readFile('src/blocker.json', 'utf8'));
  const numbered = rules.map((rule, i) => ({ id: i + 1, priority: 1, ...rule }));
  await write(`${DIR}/manifest.json`, `${JSON.stringify(manifest, null, 2)}\n`);
  await write(`${DIR}/rules.json`, `${JSON.stringify(numbered, null, 2)}\n`);
  await write(`${DIR}/background.js`, await readFile('src/extension/background.js'));
  for (const size of ICON_SIZES) await write(`${DIR}/icons/${size}.png`, await readFile(`src/extension/icon-${size}.png`));
}

async function writeJs(result) {
  if (result.errors.length) return;
  await write(`${DIR}/content.js`, result.outputFiles[0].text);
  console.log(`built extension ${VERSION} → ${DIR}`);
}

await writeExtension();

if (process.argv.includes('--watch')) {
  const out = { name: 'out', setup: (b) => b.onEnd(writeJs) };
  let js = await context({ ...options, plugins: [out] });
  await js.watch();
  // The stylesheet rides in the script: on a change under styles/, rebuild it with it
  let carried = JSON.stringify(options.define);
  let queue = Promise.resolve();
  watch('src/styles', { recursive: true }, () => {
    queue = queue.then(async () => {
      const define = await defines();
      if (JSON.stringify(define) === carried) return;
      carried = JSON.stringify(define);
      await js.dispose();
      js = await context({ ...options, define, plugins: [out] });
      await js.watch();
    });
  });
} else {
  await writeJs(await build(options));
}
