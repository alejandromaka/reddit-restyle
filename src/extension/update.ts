/* What the Safari extension needs to keep itself on the latest published
   version: read a published script's version and Reddit Blocker's rules, and
   tell which of two versions is newer. Shared by its background page (which
   fetches them) and its content script (which picks what to run). */

// Where the Publish workflow puts the scripts (GitHub Pages), set by the build
export const SITE = __SITE__;
export const RESTYLE_URL = `${SITE}/reddit-restyle.user.js`;
export const BLOCKER_URL = `${SITE}/reddit-blocker.user.js`;

// What the background page keeps in the extension's storage
export const STORED_SCRIPT = 'latestScript';
export const STORED_RULES = 'latestRules';
export interface StoredScript { version: string; code: string }
export interface StoredRules { version: string; json: string }

// A userscript's @version, or null when it has none
export function versionOf(script: string): string | null {
  const header = /\/\/ ==UserScript==([\s\S]*?)\/\/ ==\/UserScript==/.exec(script)?.[1] ?? '';
  return /^\/\/ @version\s+(\S+)\s*$/m.exec(header)?.[1] ?? null;
}

// Reddit Blocker's rules: the JSON after its header
export function rulesOf(script: string): unknown[] {
  const body = script.replace(/^[\s\S]*?\/\/ ==\/UserScript==/, '');
  const rules: unknown = JSON.parse(body);
  if (!Array.isArray(rules) || !rules.every((rule) => rule && typeof rule === 'object')) {
    throw new Error('Reddit Blocker: not a list of rules');
  }
  return rules;
}

// Userscripts numbers the rules itself; an extension's need an id each
export const numbered = (rules: unknown[]) =>
  rules.map((rule, i) => ({ id: i + 1, priority: 1, ...(rule as object) }));

// Whether version a is newer than b: dotted numbers, a missing part is 0
// (published versions are the package's with the run number on the end:
// 0.3.13.52 is newer than the 0.3.13 built on the Mac)
export function newer(a: string, b: string): boolean {
  const as = a.split('.').map(Number);
  const bs = b.split('.').map(Number);
  for (let i = 0; i < Math.max(as.length, bs.length); i++) {
    const x = as[i] ?? 0;
    const y = bs[i] ?? 0;
    if (Number.isNaN(x) || Number.isNaN(y)) return false;
    if (x !== y) return x > y;
  }
  return false;
}
