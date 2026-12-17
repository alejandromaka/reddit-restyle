/* A post's media, in the feed and on its page, as reddit.com's: a video
   (reddit's own, or a gif) plays where it is; pictures (one, or a gallery to
   swipe through; with a mouse, ‹ › too) open big when tapped or pinched (a
   pinch zooms them there, not the page: Safari zooming a page with a gallery
   on it runs out of memory and reloads the tab); a link's card opens the link
   (an outside video: ▶; RedGifs' plays here, in its own player, once tapped).
   Nothing of a video loads until it's
   played, and it plays muted if you muted the last one (core/sound). */

import { useEffect, useRef, useState } from 'preact/hooks';
import { attachHls, playsHls } from '../../../core/hls';
import { isMuted, rememberSound } from '../../../core/sound';
import { useVideoLog, videoLogOn } from '../../../core/videolog';
import { Icon } from '../../../components/icon';
import { Lightbox } from '../../../components/lightbox';
import { cx, ui } from '../../../components/ui';
import type { Image, Media } from '../contract';

export function MediaView({ media }: { media: Media }) {
  // key: another post's in its place starts over (its own fallback, not yet tapped)
  if (media.kind === 'video') return <Video key={media.url} video={media} />;
  if (media.kind === 'embed') return <Embed key={media.url} embed={media} />;
  if (media.kind === 'link') {
    return (
      <a
        class="rr-relative rr-block active:rr-opacity-100"
        href={media.url}
      >
        <Picture picture={media.card} />
        {media.playable && (
          <span class={ui.badge}>
            <Icon name="play" />
            <span class="rr-sr-only">Video</span>
          </span>
        )}
      </a>
    );
  }
  return (
    <Pictures
      pictures={media.pictures}
      big={media.big}
    />
  );
}

type VideoMedia = Extract<Media, { kind: 'video' }>;

// A video: plays where it is. An HLS stream where the browser can't play
// HLS (Chrome, Brave): through hls.js (core/hls). If the stream can't be had
// (reddit answers some with 403), its MP4 instead, playing on from the tap;
// if that can't either, says so rather than spinning
function Video({ video }: { video: VideoMedia }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [element, setElement] = useState<HTMLVideoElement | null>(null);
  const log = useVideoLog(element);
  const fallback = video.stream?.fallback;
  const [onFallback, setOnFallback] = useState(false);
  const [failed, setFailed] = useState(false);
  const viaHlsJs = Boolean(video.stream) && !onFallback && !playsHls();
  const src = onFallback ? fallback! : viaHlsJs ? undefined : video.url;
  const retry = () => {
    if (fallback && !onFallback && fallback !== video.url) setOnFallback(true);
    else setFailed(true);
  };
  useEffect(() => setElement(ref.current), []);
  useEffect(() => {
    const element = ref.current;
    if (!viaHlsJs || !element) return;
    return attachHls(element, video.url, retry);
  }, [video.url, viaHlsJs]);
  // The MP4 in its place: plays on, as the stream was asked to
  useEffect(() => {
    if (onFallback) Promise.resolve(ref.current?.play()).catch(() => undefined);
  }, [onFallback]);
  return (
    <div>
      <video
        ref={ref}
        class="rr-block rr-w-full rr-h-auto rr-max-h-[75vh] rr-rounded-media rr-bg-media-background"
        src={src}
        poster={video.poster?.url}
        width={video.poster?.width}
        height={video.poster?.height}
        controls={!failed}
        playsInline
        preload="none"
        loop={video.loop}
        muted={video.loop || isMuted()}  // a gif: no sound to begin with
        // As the last video was left, even one drawn before that changed; and remember this one's
        onPlay={video.loop ? undefined : (event) => { event.currentTarget.muted = isMuted(); }}
        onVolumeChange={video.loop ? undefined : (event) => rememberSound(event.currentTarget)}
        onError={retry}
      />
      {failed && (
        <p class="rr-py-2 rr-text-center rr-text-neutral-content-weak">
          This video can’t be played: reddit refused it (it may have been removed)
        </p>
      )}
      {videoLogOn() && log.length > 0 && (
        <pre class="rr-py-2 rr-text-xs rr-whitespace-pre-wrap rr-text-neutral-content-weak">
          {`${onFallback ? 'MP4, no sound' : viaHlsJs ? 'stream via hls.js' : 'stream via Safari'}\n${log.join('\n')}`}
        </pre>
      )}
    </div>
  );
}

type EmbedMedia = Extract<Media, { kind: 'embed' }>;

// An outside player (RedGifs'): its card until tapped, then the player in its
// place, at the card's shape. Nothing of it loads before the tap
function Embed({ embed }: { embed: EmbedMedia }) {
  const [open, setOpen] = useState(false);
  const shape = embed.card ? `${embed.card.width} / ${embed.card.height}` : '9 / 16';
  if (open) {
    return (
      <iframe
        class="rr-block rr-w-full rr-max-h-[75vh] rr-rounded-media rr-bg-media-background rr-border-0"
        style={{ aspectRatio: shape }}
        src={embed.url}
        title="Video"
        allow="autoplay; fullscreen; picture-in-picture"
        allowFullScreen
        referrerpolicy="strict-origin-when-cross-origin"
      />
    );
  }
  return (
    <button
      type="button"
      class="rr-relative rr-block rr-w-full active:rr-opacity-100"
      aria-label="Play the video"
      onClick={() => setOpen(true)}
    >
      {embed.card
        ? <Picture picture={embed.card} />
        : <span class="rr-block rr-w-full rr-max-h-[75vh] rr-rounded-media rr-bg-media-background" style={{ aspectRatio: shape }} />}
      <span class={ui.badge}>
        <Icon name="play" />
        <span class="rr-sr-only">Video</span>
      </span>
    </button>
  );
}

function Picture({ picture }: { picture: Image }) {
  return (
    <img
      class="rr-block rr-w-full rr-h-auto rr-rounded-media"
      src={picture.url}
      width={picture.width}
      height={picture.height}
      loading="lazy"
      decoding="async"
      alt=""
    />
  );
}

// A gallery's ‹ ›, as reddit.com's: over its edge, halfway down; only with a mouse (a phone swipes)
const STEP = 'rr-absolute rr-inset-y-0 rr-my-auto rr-hidden pointer-fine:rr-grid rr-place-items-center rr-w-8 rr-h-8 rr-rounded-full rr-bg-media-background rr-text-media-onBackground';

// One picture, or a gallery swiped through (which one: its badge); a tap or a pinch opens them big
function Pictures({ pictures, big }: { pictures: Image[]; big: Image[] }) {
  const [open, setOpen] = useState<number | null>(null);
  const [at, setAt] = useState(0);
  const strip = useRef<HTMLDivElement>(null);
  const here = useRef(at);
  here.current = at;
  // Safari's pinch (it zooms the page): the pictures opened big instead, to zoom there
  useEffect(() => {
    const element = strip.current;
    if (!element) return undefined;
    const pinch = (event: Event) => {
      event.preventDefault();
      setOpen(here.current);
    };
    const stop = (event: Event) => event.preventDefault();
    element.addEventListener('gesturestart', pinch);
    element.addEventListener('gesturechange', stop);
    return () => {
      element.removeEventListener('gesturestart', pinch);
      element.removeEventListener('gesturechange', stop);
    };
  }, []);
  const go = (to: number) => strip.current?.scrollTo({ left: to * strip.current.clientWidth, behavior: 'smooth' });
  return (
    <div class="rr-relative">
      <div
        ref={strip}
        class="rr-flex rr-items-center rr-overflow-x-auto rr-snap-x rr-rounded-media rr-touch-pan"
        onScroll={(event) => setAt(Math.round(event.currentTarget.scrollLeft / event.currentTarget.clientWidth))}
      >
        {pictures.map((picture, index) => (
          <button
            key={picture.url}
            type="button"
            class="rr-block rr-flex-none rr-w-full rr-snap-center active:rr-opacity-100"
            aria-label="Open the picture"
            onClick={() => setOpen(index)}
          >
            <Picture picture={picture} />
          </button>
        ))}
      </div>
      {pictures.length > 1 && <span class={ui.badge}>{at + 1}/{pictures.length}</span>}
      {at > 0 && (
        <button
          type="button"
          class={cx(STEP, 'rr-left-2')}
          aria-label="Previous picture"
          onClick={() => go(at - 1)}
        >
          <Icon name="back" />
        </button>
      )}
      {at < pictures.length - 1 && (
        <button
          type="button"
          class={cx(STEP, 'rr-right-2')}
          aria-label="Next picture"
          onClick={() => go(at + 1)}
        >
          <Icon name="forward" />
        </button>
      )}
      {open !== null && (
        <Lightbox
          pictures={big}
          start={open}
          onClose={() => setOpen(null)}
        />
      )}
    </div>
  );
}
