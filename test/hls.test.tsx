// @vitest-environment jsdom
/* Reddit's videos: through hls.js, at one quality; its MP4 if the stream
   can't be had */

import { render } from 'preact';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Media } from '../src/pages/listing/contract';
import { MediaView } from '../src/pages/listing/views/media';

type Listener = (event: string, data: never) => void;
const hls = vi.hoisted(() => ({
  supported: true,
  instances: [] as { config: unknown; listeners: Record<string, Listener>; startLevel: number; loadLevel: number; loadSource: ReturnType<typeof vi.fn>; attachMedia: ReturnType<typeof vi.fn>; startLoad: ReturnType<typeof vi.fn>; destroy: ReturnType<typeof vi.fn> }[],
}));
vi.mock('hls.js', () => {
  class Hls {
    static Events = { MANIFEST_PARSED: 'hlsManifestParsed', ERROR: 'hlsError' };
    static isSupported = () => hls.supported;
    listeners: Record<string, Listener> = {};
    startLevel = -1;
    loadLevel = -1;
    loadSource = vi.fn();
    attachMedia = vi.fn();
    startLoad = vi.fn();
    destroy = vi.fn();
    constructor(public config: unknown) { hls.instances.push(this); }
    on(name: string, listener: Listener) { this.listeners[name] = listener; }
  }
  return { default: Hls };
});

const video: Media = {
  kind: 'video', url: 'https://v.redd.it/v/HLSPlaylist.m3u8', poster: null, loop: false,
  stream: { fallback: 'https://v.redd.it/v/DASH_720.mp4' },
};
const element = () => document.querySelector('video')!;
const player = () => vi.waitFor(() => hls.instances[0] ?? Promise.reject(new Error('no hls.js yet')));

describe('a reddit video', () => {
  beforeEach(() => {
    hls.supported = true;
    hls.instances.length = 0;
    HTMLMediaElement.prototype.play = vi.fn(() => Promise.resolve());
  });
  afterEach(() => render(null, document.body));

  it('plays through hls.js, the stream loaded only once played', async () => {
    render(<MediaView media={video} />, document.body);
    const one = await player();
    expect(one.config).toEqual({ autoStartLoad: false });
    expect(one.loadSource).toHaveBeenCalledWith(video.url);
    expect(one.attachMedia).toHaveBeenCalledWith(element());
    expect(element().hasAttribute('src')).toBe(false);
    expect(one.startLoad).not.toHaveBeenCalled();
    element().dispatchEvent(new Event('play'));
    expect(one.startLoad).toHaveBeenCalled();
  });

  it('plays only its best quality, from the start', async () => {
    render(<MediaView media={video} />, document.body);
    const one = await player();
    one.listeners.hlsManifestParsed!('hlsManifestParsed', { levels: [{ bitrate: 918962 }, { bitrate: 209274 }, { bitrate: 532776 }, { bitrate: 1855599 }, { bitrate: 469413 }] } as never);
    expect([one.startLevel, one.loadLevel]).toEqual([3, 3]);
  });

  it('the stream refused (a 403): its MP4 in its place, playing on', async () => {
    render(<MediaView media={video} />, document.body);
    const one = await player();
    one.listeners.hlsError!('hlsError', { fatal: false } as never);  // hls.js gets over it itself
    expect(element().hasAttribute('src')).toBe(false);
    one.listeners.hlsError!('hlsError', { fatal: true } as never);
    await vi.waitFor(() => expect(element().getAttribute('src')).toBe('https://v.redd.it/v/DASH_720.mp4'));
    expect(one.destroy).toHaveBeenCalled();
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalled();
  });

  it('hls.js can’t play here: its MP4; that refused too, says so', async () => {
    hls.supported = false;
    render(<MediaView media={video} />, document.body);
    await vi.waitFor(() => expect(element().getAttribute('src')).toBe('https://v.redd.it/v/DASH_720.mp4'));
    expect(hls.instances).toHaveLength(0);
    expect(document.body.textContent).not.toContain('can’t be played');
    element().dispatchEvent(new Event('error'));
    await vi.waitFor(() => expect(document.body.textContent).toContain('can’t be played'));
  });

  it('RedGifs’ player: only its card until tapped, then the player', async () => {
    render(<MediaView media={{ kind: 'embed', card: { url: 'https://i.redgifs.com/i/abc.jpg', width: 360, height: 640 }, url: 'https://www.redgifs.com/ifr/abc', link: 'https://www.redgifs.com/watch/abc' }} />, document.body);
    expect(document.querySelector('iframe')).toBeNull();
    document.querySelector('button')!.click();
    await vi.waitFor(() => expect(document.querySelector('iframe')?.getAttribute('src')).toBe('https://www.redgifs.com/ifr/abc'));
    expect(document.querySelector('iframe')!.style.aspectRatio).toBe('360 / 640');
  });
});
