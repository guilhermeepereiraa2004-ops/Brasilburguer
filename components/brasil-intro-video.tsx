"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import variants from "@/data/brasil-intro-videos.json";
import { BrasilIntroFirstFrame } from "./brasil-intro-first-frame";
import { brasilIntroBootstrap, brasilIntroPlaybackRate } from "./brasil-intro-bootstrap";
import { selectBrasilIntroSource } from '@/domain/brasil-intro-source';

export function BrasilIntroVideo({ playing = true, loop = false, onComplete, onError }: { playing?: boolean; loop?: boolean; onComplete?: () => void; onError?: () => void }) {
  const root = useRef<HTMLDivElement>(null), video = useRef<HTMLVideoElement>(null);
  const [ready, setReady] = useState(false);
  const wantsPlayback = useRef(playing), complete = useRef(onComplete), fail = useRef(onError);
  useEffect(() => { complete.current = onComplete; fail.current = onError; }, [onComplete, onError]);
  useLayoutEffect(() => {
    wantsPlayback.current = playing;
    const clip = video.current;
    if (!clip || !ready) return;
    clip.defaultPlaybackRate = brasilIntroPlaybackRate;
    clip.playbackRate = brasilIntroPlaybackRate;
    if (playing) void clip.play().catch(error => { if (error?.name !== "AbortError") fail.current?.(); });
    else clip.pause();
  }, [playing, ready]);

  useLayoutEffect(() => {
    const clip = video.current, container = root.current;
    if (!clip || !container) return;
    // Preserve playback already started by the inline HTML bootstrap.
    let disposed = false, source = clip.getAttribute("src") || "", resumeAt = 0, seeking = false;
    const showFirstDecodedFrame = () => {
      if (disposed) return;
      seeking = false;
      setReady(true);
    };
    const loaded = () => {
      if (resumeAt > .03 && resumeAt < clip.duration) { seeking = true; clip.currentTime = resumeAt; }
      else showFirstDecodedFrame();
    };
    const seeked = () => { if (seeking) showFirstDecodedFrame(); };
    const ended = () => { if (!disposed) complete.current?.(); };
    const failed = () => { if (!disposed) fail.current?.(); };
    const select = () => {
      const next = selectBrasilIntroSource(variants,window.innerWidth,window.innerHeight,window.devicePixelRatio);
      if (source === next.src) {
        if (clip.readyState >= 2) showFirstDecodedFrame();
        return;
      }
      resumeAt = source ? clip.currentTime : 0;
      source = next.src;
      clip.pause();
      setReady(false);
      clip.src = next.src;
      clip.load();
    };
    clip.addEventListener("loadeddata", loaded);
    clip.addEventListener("seeked", seeked);
    clip.addEventListener("ended", ended);
    clip.addEventListener("error", failed);
    const resize = new ResizeObserver(select);
    resize.observe(container);
    select();
    if (clip.error) failed();
    else if (clip.ended && !clip.loop) ended();
    return () => {
      disposed = true;
      resize.disconnect();
      clip.removeEventListener("loadeddata", loaded);
      clip.removeEventListener("seeked", seeked);
      clip.removeEventListener("ended", ended);
      clip.removeEventListener("error", failed);
      clip.pause();
      clip.removeAttribute("src");
      clip.load();
    };
  }, []);

  return <div ref={root} className="bb-intro-video" data-ready={ready} suppressHydrationWarning role="img" aria-label="Brasil Burguer — O Brasil em cada mordida">
    <BrasilIntroFirstFrame/>
    <video ref={video} autoPlay={playing} muted playsInline preload="auto" loop={loop} suppressHydrationWarning aria-hidden="true"/>
    <script dangerouslySetInnerHTML={{ __html: brasilIntroBootstrap }}/>
  </div>;
}
