import { execFileSync } from 'node:child_process';
import { copyFileSync, cpSync, existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const upstream = 'https://github.com/realkadera/OpenScim.git';
const revision = '5a61ccb20997f035d79eceb71b1a654b403126f5';
const root = fileURLToPath(new URL('./.openscim-upstream/', import.meta.url));
const base = '/openscim-runtime/';
const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
const npm = (...args) => execFileSync(process.platform === 'win32' ? 'npm.cmd' : 'npm', args, {
  cwd: root, stdio: 'inherit', shell: process.platform === 'win32',
});

if (!existsSync(join(root, '.git'))) {
  execFileSync('git', ['clone', '--no-checkout', upstream, root], { stdio: 'inherit' });
  git('checkout', '--detach', revision);
}
if (git('rev-parse', 'HEAD').trim() !== revision) throw Error('OpenScim checkout differs from the pinned revision.');
if (!existsSync(join(root, 'node_modules', 'vite'))) npm('ci');

function patch(path, edit) {
  const original = git('show', `${revision}:${path}`);
  const next = edit(original);
  if (next === original) throw Error(`Could not apply the mount changes to ${path}`);
  writeFileSync(join(root, path), next);
}

patch('vite.config.js', text => text.replace('root: "client",', `root: "client",\n    base: ${JSON.stringify(base)},`));
patch('client/index.html', text => text.replace('location.pathname.split', `location.pathname.slice(${base.length}).split`));
patch('client/assets/player.js', text => text
  .replace('location.pathname.split', `location.pathname.slice(${base.length}).split`)
  .replaceAll('"/osrs-cache"', `"${base}osrs-cache"`)
  .replace('indexedDB.open("osrs-yama-cache",', 'indexedDB.open("crwm-openscim-cache",'));
patch('client/assets/Grid.js', text => text.replace(String.raw`^\/assets\/ui\/packs\/`, String.raw`^(?:\/openscim-runtime)?\/assets\/ui\/packs\/`));
patch('client/assets/application.js', text => text
  .replace('return window.location.pathname\n', `return window.location.pathname.slice(${base.length})\n`)
  .replace('const hg = hf ? "/" + hf + "/" : "/";', 'if (!hf) { window.location.assign("/scim/"); return; }\n    const hg = "/" + hf + "/";')
  .replace('"" + hg + preservedQueryString(query)', `"${base.slice(0,-1)}" + hg + preservedQueryString(query)`)
  .replace('"/" + preservedQueryString()', `"${base}" + preservedQueryString()`)
  .replace('window.history.replaceState(null, "", "/");', 'window.location.assign("/scim/");')
  .replace('dC(ESC_PRIORITY.ENCOUNTER_PICKER, isOpen, onClose);', 'dC(ESC_PRIORITY.ENCOUNTER_PICKER, isOpen, onClose);\n  (0, React.useEffect)(() => { if (isOpen) window.location.assign("/scim/"); }, [isOpen]);')
  .replace('const sM = (0, jsxRuntime.jsxs)(jsxRuntime.Fragment, {\n    children: [', `const sM = (0, jsxRuntime.jsxs)(jsxRuntime.Fragment, {
    children: [
      (0, jsxRuntime.jsx)("a", {
        className: "controls-toggle-open",
        "data-menu-item": "return-lobby",
        href: "/scim/",
        children: "Return to Lobby",
      }),
      (0, jsxRuntime.jsx)("a", {
        className: "controls-toggle-open",
        "data-menu-item": "crwm-home",
        href: "/",
        children: "Come Raid With Me homepage",
      }),`)
  .replace('window.history.pushState(null, "", "/r/" + sP);', `window.history.pushState(null, "", "${base}r/" + sP);`));

npm('run', 'assets');
// These equipment icons are requested by the picker but absent from upstream's asset list.
await Promise.all([1405, 11663, 20657, 21795, 28260, 30634].map(async id => {
  const target = join(root, 'client', 'assets', 'items', `${id}.png`);
  if (existsSync(target)) return;
  const response = await fetch(`https://static.runelite.net/cache/item/icon/${id}.png`, { signal: AbortSignal.timeout(15000) });
  if (!response.ok || !response.headers.get('content-type')?.startsWith('image/png')) {
    throw Error(`RuneLite item icon ${id} could not be prepared (${response.status}).`);
  }
  writeFileSync(target, new Uint8Array(await response.arrayBuffer()));
}));
npm('run', 'build');

const dist = join(root, 'dist');
// OpenScim's runtime cache and sprite fetches are strings outside Vite's import graph.
for (const file of readdirSync(dist, { recursive: true, withFileTypes: true })) {
  if (!file.isFile() || !/\.(?:js|css|html)$/.test(file.name)) continue;
  const path = join(file.parentPath, file.name);
  const original = readFileSync(path, 'utf8');
  const next = original.replace(/(["'`(])\/(assets\/|osrs-cache\/|fonts\/|bzip2(?:-module\.js|\.wasm)|(?:red|yellow)_click(?:_sheet)?\.webp)/g, `$1${base}$2`);
  if (next !== original) writeFileSync(path, next);
}
copyFileSync(join(root, 'LICENSE-MIT'), join(dist, 'LICENSE-MIT.txt'));
cpSync(dist, fileURLToPath(new URL('./openscim-runtime/', import.meta.url)), { recursive: true });
console.log(`OpenScim ${revision} is ready at ${base}`);
