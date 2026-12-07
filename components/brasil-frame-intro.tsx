"use client";

import { useEffect, useRef } from "react";

type Layer = { frames: number[]; sheets: string[] };
type Manifest = { fps: number; duration: number; width: number; height: number; columns: number; perSheet: number; layers: { background: Layer; foreground: Layer } };
type Assets = { manifest: Manifest; blobs: Map<string, Blob> };
type Sheet = ImageBitmap | HTMLImageElement;
const assetRoot = "/brasil-burguer/loader/quadros-v1/";
let cachedAssets: Promise<Assets> | undefined;

async function loadAssets() {
  if (!cachedAssets) cachedAssets = (async () => {
    const response = await fetch(`${assetRoot}manifest.json`);
    if (!response.ok) throw new Error("Opening unavailable");
    const manifest: Manifest = await response.json();
    const names = [...manifest.layers.background.sheets, ...manifest.layers.foreground.sheets];
    const blobs = new Map<string, Blob>();
    await Promise.all(names.map(async name => {
      const image = await fetch(assetRoot + name);
      if (!image.ok) throw new Error("Opening frame unavailable");
      blobs.set(name, await image.blob());
    }));
    return { manifest, blobs };
  })().catch(error => { cachedAssets = undefined; throw error; });
  return cachedAssets;
}

async function decode(blob: Blob): Promise<Sheet> {
  if (typeof createImageBitmap === "function") return createImageBitmap(blob);
  const url = URL.createObjectURL(blob);
  const image = new Image();
  try { image.src = url; await image.decode(); return image; }
  finally { URL.revokeObjectURL(url); }
}
function release(sheet: Sheet) { if ("close" in sheet) sheet.close(); else sheet.src = ""; }

export function BrasilFrameIntro({ motion = true, playing = true, loop = false, onComplete, onError }: { motion?: boolean; playing?: boolean; loop?: boolean; onComplete?: () => void; onError?: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const isPlaying = useRef(playing);
  const finish = useRef(onComplete), fail = useRef(onError);
  useEffect(() => { isPlaying.current = playing; }, [playing]);
  useEffect(() => { finish.current = onComplete; fail.current = onError; }, [onComplete, onError]);

  useEffect(() => {
    const node = canvas.current;
    const context = node?.getContext("2d", { alpha: false });
    if (!node || !context) return;
    let disposed = false, raf = 0, elapsed = 0, lastTick = 0, lastFrame = -1, dirty = true;
    let assets: Assets | undefined;
    let screenWidth = 1, screenHeight = 1, reserve = 64;
    const sheets = new Map<string, Sheet>();
    const decoding = new Map<string, Promise<void>>();
    const resize = () => {
      const bounds = node.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      node.width = screenWidth = Math.max(1, Math.round(bounds.width * dpr));
      node.height = screenHeight = Math.max(1, Math.round(bounds.height * dpr));
      const controls = node.closest("dialog,main")?.querySelector(".bb-loader-controls,.bb-loader-preview-actions")?.getBoundingClientRect();
      reserve = Math.max(64, controls ? bounds.bottom - controls.top + 12 : 64) * dpr;
      context.imageSmoothingEnabled = true;
      context.imageSmoothingQuality = "high";
      context.fillStyle = "#2c090d";
      context.fillRect(0, 0, screenWidth, screenHeight);
      dirty = true;
    };
    const observer = new ResizeObserver(resize);
    observer.observe(node);
    resize();

    const sheetName = (layer: Layer, frame: number) => layer.sheets[Math.floor(layer.frames[frame] / assets!.manifest.perSheet)];
    const warm = (name: string) => {
      if (sheets.has(name)) return Promise.resolve();
      if (decoding.has(name)) return decoding.get(name)!;
      const pending = decode(assets!.blobs.get(name)!).then(sheet => {
        if (disposed) release(sheet); else { sheets.set(name, sheet); dirty = true; }
      }).finally(() => decoding.delete(name));
      decoding.set(name, pending);
      return pending;
    };
    const paint = (frame: number) => {
      const { manifest } = assets!;
      const layers = manifest.layers;
      const background = sheets.get(sheetName(layers.background, frame));
      const foreground = sheets.get(sheetName(layers.foreground, frame));
      if (!background || !foreground) return false;
      const draw = (sheet: Sheet, layer: Layer, cover: boolean) => {
        const tile = layer.frames[frame] % manifest.perSheet;
        const scale = cover ? Math.max(screenWidth / manifest.width, screenHeight / manifest.height) : Math.min(screenWidth / manifest.width, Math.max(1, screenHeight - reserve) / manifest.height);
        const width = manifest.width * scale, height = manifest.height * scale;
        context.drawImage(sheet, (tile % manifest.columns) * manifest.width, Math.floor(tile / manifest.columns) * manifest.height, manifest.width, manifest.height, (screenWidth - width) / 2, ((cover ? screenHeight : Math.max(1, screenHeight - reserve)) - height) / 2, width, height);
      };
      draw(background, layers.background, true);
      draw(foreground, layers.foreground, false);
      node.dataset.frame = String(frame);
      return true;
    };
    const tick = (now: number) => {
      if (disposed || !assets) return;
      const { manifest } = assets;
      if (motion && isPlaying.current && lastTick) elapsed += Math.min(now - lastTick, 100);
      lastTick = now;
      if (elapsed >= manifest.duration * 1000) {
        if (loop) elapsed %= manifest.duration * 1000;
        else { finish.current?.(); return; }
      }
      const count = manifest.layers.background.frames.length;
      const frame = motion ? Math.min(count - 1, Math.floor(elapsed / 1000 * manifest.fps)) : Math.min(count - 1, Math.floor(2.5 * manifest.fps));
      const needed = new Set<string>();
      for (const layer of Object.values(manifest.layers)) {
        for (const offset of [0, 8, -8]) {
          const next = loop ? (frame + offset + count) % count : Math.max(0, Math.min(count - 1, frame + offset));
          needed.add(sheetName(layer, next));
        }
      }
      for (const name of needed) void warm(name).catch(() => fail.current?.());
      for (const [name, image] of sheets) if (!needed.has(name)) { release(image); sheets.delete(name); }
      if (dirty || frame !== lastFrame) { if (paint(frame)) { lastFrame = frame; dirty = false; } }
      raf = window.requestAnimationFrame(tick);
    };
    void loadAssets().then(async loaded => {
      if (disposed) return;
      assets = loaded;
      const initial = motion ? 0 : 75;
      await Promise.all(Object.values(loaded.manifest.layers).flatMap(layer => [warm(sheetName(layer, initial)), warm(sheetName(layer, Math.min(128, initial + 8)))]));
      if (!disposed) raf = window.requestAnimationFrame(tick);
    }).catch(() => { if (!disposed) fail.current?.(); });
    return () => {
      disposed = true;
      observer.disconnect();
      window.cancelAnimationFrame(raf);
      for (const sheet of sheets.values()) release(sheet);
      sheets.clear();
    };
  }, [motion, loop]);

  return <canvas ref={canvas} className="bb-frame-intro" role="img" aria-label="Brasil Burguer — O Brasil em cada mordida"/>;
}
