import firstFrame from "@/data/brasil-intro-first-frame.json";
import variants from "@/data/brasil-intro-videos.json";

// This small, exact first frame is part of the HTML: no image/font request.
// Match the native video's cover geometry, including its protected text area.
const compositionStyles = variants.map((item, index) => {
  const size = `max(${100 * item.side / item.width}vw,${100 * item.side / item.height}dvh)`;
  const offset = `max(${2000 / item.width}vw,${2000 / item.height}dvh)`;
  const rule = `.bb-intro-first-frame .bb-intro-first-art{width:${size};top:calc(50% - ${offset})}`;
  return index === variants.length - 1 ? rule : `@media(max-aspect-ratio:${item.maxRatio}){${rule}}`;
}).reverse().join("");

export const loaderCriticalStyles = `
.bb-loader{position:fixed;inset:0;z-index:2147483000;box-sizing:border-box;width:100%;max-width:none;height:100dvh;max-height:100dvh;margin:0;padding:0;border:0;background:radial-gradient(ellipse at 80% 47%,#6d271c55,transparent 54%),linear-gradient(112deg,#1a0609,#2c090d 56%,#20070b);overflow:hidden}
.bb-loader[open]{display:block}.bb-loader::backdrop{background:transparent}
body:has(.bb-loader[open]){overflow:hidden}
.bb-identity:has(>.bb-loader[open]:not([data-state="leaving"]))>:not(.bb-loader){visibility:hidden}
.bb-loader-scene{position:relative;width:100%;height:100%}
.bb-intro-video,.bb-intro-first-frame{position:absolute;inset:0;width:100%;height:100%;background:radial-gradient(ellipse at 80% 47%,#6d271c55,transparent 54%),linear-gradient(112deg,#1a0609,#2c090d 56%,#20070b)}
.bb-intro-video video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:0}
.bb-intro-video[data-ready="true"] video{opacity:1}
.bb-intro-video[data-ready="true"] .bb-intro-first-frame{visibility:hidden}
`;

export function BrasilIntroFirstFrame() {
  return <div className="bb-intro-first-frame" aria-hidden="true">
    <style>{`.bb-intro-first-frame .bb-intro-first-art{position:absolute;left:50%;height:auto;max-width:none;transform:translate(-50%,-50%)}${compositionStyles}`}</style>
    {/* Inline media intentionally bypasses Next image optimization/network. */}
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img className="bb-intro-first-art" src={firstFrame.src} alt="" width={720} height={720} decoding="sync"/>
  </div>;
}
