// @vitest-environment jsdom
/* The video log: off unless asked for in the address; once on, what the
   player did after the tap, under the video */

import { render } from 'preact';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Media } from '../src/pages/listing/contract';

vi.mock('hls.js', () => ({
  default: class {
    static Events = {};
    static isSupported = () => true;
    on() {}
    loadSource() {}
    attachMedia() {}
    startLoad() {}
    destroy() {}
  },
}));

const video: Media = {
  kind: 'video', url: 'https://v.redd.it/v/HLSPlaylist.m3u8', poster: null, loop: false,
  stream: { fallback: 'https://v.redd.it/v/DASH_720.mp4' },
};

async function show(search: string) {
  vi.resetModules();
  history.replaceState(null, '', `/r/videos/${search}`);
  const { MediaView } = await import('../src/pages/listing/views/media');
  render(<MediaView media={video} />, document.body);
  await new Promise((done) => setTimeout(done, 100));  // its effects: the log listening
  return document.querySelector('video')!;
}

describe('the video log', () => {
  afterEach(() => { render(null, document.body); localStorage.clear(); });

  it('shows nothing unless asked for', async () => {
    const element = await show('');
    element.dispatchEvent(new Event('play'));
    await vi.waitFor(() => expect(document.querySelector('pre')).toBeNull());
  });

  it('once asked for, logs from the tap on, and stays on until =0', async () => {
    const element = await show('?rr-video-log=1');
    element.dispatchEvent(new Event('waiting'));  // before the tap: not logged
    element.dispatchEvent(new Event('play'));
    element.dispatchEvent(new Event('waiting'));
    const log = await vi.waitFor(() => document.querySelector('pre') ?? Promise.reject(new Error('no log')));
    await vi.waitFor(() => expect(log.textContent!.split('\n')).toHaveLength(3));
    expect(log.textContent).toMatch(/^stream via hls.js\n0\.0s play .*\n\d\.\ds waiting /);
    render(null, document.body);
    await show('');
    expect(localStorage.getItem('reddit-restyle:video-log')).toBe('true');
    await show('?rr-video-log=0');
    expect(localStorage.getItem('reddit-restyle:video-log')).toBe('false');
  });
});
