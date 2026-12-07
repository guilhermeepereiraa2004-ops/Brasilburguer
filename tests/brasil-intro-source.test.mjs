import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,access} from 'node:fs/promises';
import {selectBrasilIntroSource} from '../domain/brasil-intro-source.ts';
const variants=JSON.parse(await readFile(new URL('../data/brasil-intro-videos.json',import.meta.url),'utf8'));
test('large and dense displays select a native high-resolution clip in the same composition',()=>{
 for(const [w,h,dpr,name] of [[2560,905,1,'larga'],[3840,2160,1,'horizontal'],[3440,1440,1,'horizontal'],[1920,1080,1,'horizontal'],[390,844,3,'vertical']]){
  const source=selectBrasilIntroSource(variants,w,h,dpr),variant=variants.find(v=>v.name===name);
  assert.equal(source.src,variant.hq.src);assert.ok(source.width>variant.width);assert.ok(source.height>variant.height);
 }
});
test('small screens avoid unnecessary video weight, and parser/hydration selectors agree',()=>{
 const source=selectBrasilIntroSource(variants,390,844,1);assert.equal(source.src,variants.find(v=>v.name==='vertical').src);
 const parserSelector=Function(`return (${selectBrasilIntroSource.toString()})`)();
 for(const [w,h,dpr] of [[320,740,1],[1366,768,1],[2560,905,1.5],[3840,2160,2]])assert.deepEqual(parserSelector(variants,w,h,dpr),selectBrasilIntroSource(variants,w,h,dpr));
});
test('each resolution keeps the approved aspect geometry and references a local file',async()=>{
 for(const v of variants){assert.ok(v.hq);assert.ok(Math.abs(v.hq.width/v.hq.height-v.ratio)<.005);assert.ok(v.hq.width%2===0&&v.hq.height%2===0);await access(new URL(`../public${v.hq.src}`,import.meta.url));}
 const frame=JSON.parse(await readFile(new URL('../data/brasil-intro-first-frame.json',import.meta.url),'utf8'));assert.ok(frame.src.startsWith('data:image/webp;base64,'));assert.ok(Buffer.from(frame.src.split(',')[1],'base64').length<100000);
});
