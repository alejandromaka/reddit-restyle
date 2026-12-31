/* Reddit's own videos are HLS streams, played through hls.js on every
   browser. Each plays only its best quality: a switch of quality mid-play
   freezes Safari's picture for seconds. */

import Hls from 'hls.js';

/* Plays the stream at url in video. Nothing loads until it's played (as
   preload="none"). Calls fail if hls.js can't play here, or the stream can't
   be had (a 403). Returns the clean-up. */
export function attachHls(video: HTMLVideoElement, url: string, fail: () => void): () => void {
  if (!Hls.isSupported()) {
    fail();
    return () => undefined;
  }
  const hls = new Hls({ autoStartLoad: false });
  hls.on(Hls.Events.MANIFEST_PARSED, (_, { levels }) => {
    const best = levels.reduce((top, level, index) => (level.bitrate > levels[top]!.bitrate ? index : top), 0);
    hls.startLevel = best;
    hls.loadLevel = best;  // fixed: no switching
  });
  hls.on(Hls.Events.ERROR, (_, data) => {
    if (!data.fatal) return;
    hls.destroy();
    fail();
  });
  const start = () => hls.startLoad();
  hls.loadSource(url);
  hls.attachMedia(video);
  video.addEventListener('play', start);
  if (!video.paused) start();
  return () => {
    video.removeEventListener('play', start);
    hls.destroy();
  };
}
