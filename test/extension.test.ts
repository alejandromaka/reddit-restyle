// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { newer, numbered, rulesOf, versionOf } from '../src/extension/update';

const published = (version: string, body: string) => `// ==UserScript==
// @name         Reddit Restyle
// @version      ${version}
// @updateURL    https://example.github.io/reddit-restyle/reddit-restyle.user.js
// ==/UserScript==
${body}`;

describe('the published scripts', () => {
  it('reads the @version', () => {
    expect(versionOf(published('0.3.13.52', ''))).toBe('0.3.13.52');
    expect(versionOf('console.log(1)')).toBeNull();
  });

  it('reads Reddit Blocker’s rules, numbered for the extension', () => {
    const rules = rulesOf(published('0.3.13.52', '\n[{"action":{"type":"block"},"condition":{"urlFilter":"x"}}]\n'));
    expect(numbered(rules)).toEqual([{ id: 1, priority: 1, action: { type: 'block' }, condition: { urlFilter: 'x' } }]);
    expect(() => rulesOf(published('1', '{"not":"rules"}'))).toThrow();
  });

  it('tells a published version from the one built on the Mac', () => {
    expect(newer('0.3.13.52', '0.3.13')).toBe(true);
    expect(newer('0.3.13.52', '0.3.14')).toBe(false);
    expect(newer('0.3.13', '0.3.13')).toBe(false);
    expect(newer('0.3.13.9', '0.3.13.10')).toBe(false);
    expect(newer('junk', '0.3.13')).toBe(false);
  });
});

describe('the content script', () => {
  let stored: Record<string, unknown>;
  let ran: boolean;
  const sendMessage = vi.fn((message: { type: string }) => Promise.resolve(message.type === 'restyle-run' ? { ran } : undefined));
  const bundled = vi.fn();

  beforeEach(() => {
    vi.resetModules();
    stored = {};
    ran = true;
    sendMessage.mockClear();
    bundled.mockClear();
    delete document.documentElement.dataset.restyleFrom;
    vi.stubGlobal('__bundledRestyle__', bundled);
    vi.stubGlobal('browser', {
      storage: { local: { get: (key: string) => Promise.resolve(key in stored ? { [key]: stored[key] } : {}) } },
      runtime: { sendMessage },
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  const start = async () => {
    await import('../src/extension/content');
    await vi.waitFor(() => expect(sendMessage).toHaveBeenCalledWith({ type: 'restyle-check' }));
  };
  const asked = () => sendMessage.mock.calls.map(([message]) => message.type);

  it('runs the built-in restyle when nothing was fetched yet', async () => {
    await start();
    expect(bundled).toHaveBeenCalledOnce();
    expect(asked()).toEqual(['restyle-check']);
    expect(document.documentElement.dataset.restyleFrom).toBe('0.3.13 (built in)');
  });

  it('has the fetched restyle run when it’s newer', async () => {
    stored.latestScript = { version: '0.3.13.52', code: 'x' };
    await start();
    expect(asked()).toEqual(['restyle-run', 'restyle-check']);
    expect(bundled).not.toHaveBeenCalled();
  });

  it('keeps the built-in one when it’s newer than what was fetched', async () => {
    stored.latestScript = { version: '0.3.12.40', code: 'x' };
    await start();
    expect(asked()).toEqual(['restyle-check']);
    expect(bundled).toHaveBeenCalledOnce();
  });

  it('falls back to the built-in one when the fetched one didn’t run', async () => {
    stored.latestScript = { version: '0.3.13.52', code: 'x' };
    ran = false;
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    await start();
    expect(bundled).toHaveBeenCalledOnce();
  });
});
