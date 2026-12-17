/* A video's log, to see on the phone itself (no Web Inspector) why one
   freezes after it starts. Off unless asked for: open any page with
   ?rr-video-log=1 at the end of its address (=0 turns it off again; this
   device remembers it). Then under each video, once played: what its player
   did and when, in seconds from the tap. "size" is the picture's size, so a
   freeze followed by a bigger size is Safari switching to a sharper copy. */

import { useEffect, useState } from 'preact/hooks';

const KEY = 'reddit-restyle:video-log';

function asked(): boolean {
  const param = new URLSearchParams(location.search).get('rr-video-log');
  if (param !== null) localStorage.setItem(KEY, String(param !== '0'));
  return localStorage.getItem(KEY) === 'true';
}

let on: boolean | null = null;
export const videoLogOn = () => (on ??= asked());

const EVENTS = ['play', 'playing', 'waiting', 'stalled', 'pause', 'seeking', 'error', 'resize', 'ended'] as const;

export function useVideoLog(video: HTMLVideoElement | null): string[] {
  const [lines, setLines] = useState<string[]>([]);
  useEffect(() => {
    if (!video || !videoLogOn()) return undefined;
    let start = 0;
    const note = (event: Event) => {
      if (event.type === 'play' && !start) start = performance.now();
      if (!start) return;  // before the tap: nothing yet
      const at = ((performance.now() - start) / 1000).toFixed(1);
      const end = video.buffered.length ? video.buffered.end(video.buffered.length - 1) : 0;
      const size = video.videoWidth ? ` size ${video.videoWidth}×${video.videoHeight}` : '';
      const line = `${at}s ${event.type} · at ${video.currentTime.toFixed(1)} · loaded to ${end.toFixed(1)}${size}`;
      setLines((all) => [...all, line]);
    };
    for (const type of EVENTS) video.addEventListener(type, note);
    return () => { for (const type of EVENTS) video.removeEventListener(type, note); };
  }, [video]);
  return lines;
}
