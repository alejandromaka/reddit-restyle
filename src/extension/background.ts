/* Reddit Restyle's background page (the Safari extension only): keeps the
   extension on the latest published version without a rebuild in Xcode.
   Each time an old.reddit.com page starts, the content script asks it to
   check GitHub Pages (at most once a minute). A newer restyle is kept in the
   extension's storage, and from the next page on it's run here, in the page
   (Safari won't run code from a string in a content script: Manifest V3);
   newer Reddit Blocker rules replace the ones built in. When a fetch fails,
   what's kept (or built in) stays. */

import { BLOCKER_URL, RESTYLE_URL, STORED_RULES, STORED_SCRIPT, numbered, rulesOf, versionOf, type StoredRules, type StoredScript } from './update';
import { extension, type Sender } from './api';

const api = extension();
const EVERY = 60_000;
let checked = 0;

async function published(url: string) {
  const response = await fetch(url, { cache: 'no-cache' });
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  const text = await response.text();
  const version = versionOf(text);
  if (!version) throw new Error(`${url}: no @version`);
  return { text, version };
}

async function updateScript() {
  const { text, version } = await published(RESTYLE_URL);
  const kept = (await api.storage.local.get(STORED_SCRIPT))[STORED_SCRIPT] as StoredScript | undefined;
  if (kept?.version === version) return;
  await api.storage.local.set({ [STORED_SCRIPT]: { version, code: text } satisfies StoredScript });
  console.log(`Reddit Restyle: ${version} kept, for the next page`);
}

async function updateRules() {
  const { text, version } = await published(BLOCKER_URL);
  const json = JSON.stringify(numbered(rulesOf(text)));
  const kept = (await api.storage.local.get(STORED_RULES))[STORED_RULES] as StoredRules | undefined;
  if (kept?.json === json) return;
  const dnr = api.declarativeNetRequest;
  const old = await dnr.getDynamicRules();
  await dnr.updateDynamicRules({ removeRuleIds: old.map((rule) => rule.id), addRules: JSON.parse(json) });
  // Only once the new rules are in: the built-in ones off
  await dnr.updateEnabledRulesets({ disableRulesetIds: ['blocker'] });
  await api.storage.local.set({ [STORED_RULES]: { version, json } satisfies StoredRules });
  console.log(`Reddit Blocker: rules from ${version}`);
}

function check() {
  if (Date.now() - checked < EVERY) return;
  checked = Date.now();
  for (const update of [updateScript, updateRules]) {
    update().catch((error) => console.warn('Reddit Restyle: update check failed', error));
  }
}

// In the page, as the Userscripts app runs it: a <script> (old.reddit.com's
// own policy allows that). True when it ran to the end.
function inPage(code: string, version: string) {
  const html = document.documentElement;
  const script = document.createElement('script');
  script.textContent = `${code}\n;document.documentElement.dataset.restyleFrom = ${JSON.stringify(`${version} (latest)`)};`;
  (document.head ?? html).appendChild(script);
  script.remove();
  return html.dataset.restyleFrom === `${version} (latest)`;
}

async function run(sender: Sender) {
  const tabId = sender.tab?.id;
  const latest = (await api.storage.local.get(STORED_SCRIPT))[STORED_SCRIPT] as StoredScript | undefined;
  if (tabId == null || !latest) return { ran: false };
  const [injected] = await api.scripting.executeScript({
    target: { tabId, frameIds: [sender.frameId ?? 0] },
    world: 'MAIN',
    injectImmediately: true,
    func: inPage,
    args: [latest.code, latest.version],
  });
  return { ran: injected?.result === true };
}

api.runtime.onMessage.addListener((message, sender) => {
  if (!sender.url?.startsWith('https://old.reddit.com/')) return undefined;
  const type = (message as { type?: string } | null)?.type;
  if (type === 'restyle-run') {
    return run(sender).catch((error) => {
      console.warn('Reddit Restyle: the latest one did not run', error);
      return { ran: false };
    });
  }
  if (type === 'restyle-check') check();
  return undefined;
});
