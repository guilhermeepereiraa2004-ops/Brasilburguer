export type BrasilHostConfig = { vercel?: string; productionHost?: string; deploymentHost?: string; appURL?: string; authRequired?: string };
export function brasilHostConfig():BrasilHostConfig{return {vercel:process.env.VERCEL,productionHost:process.env.VERCEL_PROJECT_PRODUCTION_URL,deploymentHost:process.env.VERCEL_URL,appURL:process.env.BRASIL_APP_URL,authRequired:process.env.BRASIL_REQUIRE_AUTH};}
export function brasilAllowedHosts(config:BrasilHostConfig){
  const hosts=new Set<string>();
  for(const value of [config.productionHost,config.deploymentHost,config.appURL]){
    if(!value)continue;
    try{const url=new URL(value.includes('://')?value:`https://${value}`);if(url.protocol==='https:')hosts.add(url.host.toLowerCase());}catch{}
  }
  return hosts;
}
export function brasilRequestPolicy(request:Request,config=brasilHostConfig()){
  const host=(request.headers.get('host')??'').toLowerCase(),url=new URL(request.url);
  const local=!config.vercel&&/^(?:localhost|127\.0\.0\.1)(?::\d+)?$/.test(host);
  if(!local&&!brasilAllowedHosts(config).has(host))return {allowed:false,local:false,admin:false};
  if(request.headers.get('sec-fetch-site')==='cross-site')return {allowed:false,local,admin:false};
  const origin=request.headers.get('origin');
  if(origin){try{const source=new URL(origin);if(source.host.toLowerCase()!==host||(!local&&source.protocol!=='https:'))return {allowed:false,local,admin:false};}catch{return {allowed:false,local,admin:false};}}
  const publicRoute=(request.method==='GET'&&['/api/catalog','/api/brasil/settings'].includes(url.pathname))||(request.method==='POST'&&url.pathname==='/api/brasil/orders');
  return {allowed:true,local:local&&config.authRequired!=='1',admin:!publicRoute};
}
