export type IntroSource = {src:string;width:number;height:number};
export type IntroVariant = IntroSource & {ratio:number;hq?:IntroSource};
/** Same selection in the parser bootstrap and React; preserve the protected composition. */
export function selectBrasilIntroSource(variants:readonly IntroVariant[],width:number,height:number,density=1):IntroSource {
  const ratio=width/Math.max(1,height);
  const variant=variants.reduce((best,item)=>Math.abs(Math.log(item.ratio/ratio))<Math.abs(Math.log(best.ratio/ratio))?item:best);
  const dpr=Math.min(2,Math.max(1,density||1)),targetWidth=width*dpr,targetHeight=height*dpr;
  if(variant.hq&&Math.max(targetWidth/variant.width,targetHeight/variant.height)>1.05)return variant.hq;
  return {src:variant.src,width:variant.width,height:variant.height};
}
