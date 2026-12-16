/* Reddit Restyle's content script (the Safari extension only): has the
   background page run the latest restyle it fetched from GitHub Pages, or
   runs the one built into the extension when that's newer, when there's none
   yet (first run, nothing fetched), or when the latest one didn't run. Then
   asks the background page to check for a newer one, for the next page.
   Which ran is on <html data-restyle-from>. */

import { STORED_SCRIPT, newer, type StoredScript } from './update';
import { extension } from './api';

// The restyle built into the extension (the build wraps it in this function)
declare function __bundledRestyle__(): void;
declare const __BUNDLED_VERSION__: string;

const api = extension();

function bundled() {
  __bundledRestyle__();
  const html = document.documentElement;
  if (html) html.dataset.restyleFrom = `${__BUNDLED_VERSION__} (built in)`;
}

async function start() {
  const latest = (await api.storage.local.get(STORED_SCRIPT))[STORED_SCRIPT] as StoredScript | undefined;
  if (!latest || !newer(latest.version, __BUNDLED_VERSION__)) return bundled();
  const answer = (await api.runtime.sendMessage({ type: 'restyle-run' })) as { ran?: boolean } | undefined;
  if (answer?.ran) return;
  // The fetched restyle didn't run (or broke): the built-in one instead. Two
  // started can't both draw: the restyle stops when the page already has one.
  console.warn(`Reddit Restyle: ${latest.version} didn't run, running the built-in one`);
  bundled();
}

start()
  .catch((error) => {
    console.warn('Reddit Restyle: running the built-in one', error);
    bundled();
  })
  .finally(() => {
    api.runtime.sendMessage({ type: 'restyle-check' }).catch(() => {});
  });
