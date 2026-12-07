import test from 'node:test';
import assert from 'node:assert/strict';
import { brasilInstallPlatform, requestBrasilInstall } from '../domain/brasil-install.ts';

test('detects iPhone and desktop-mode iPad without treating a Mac or touch Windows PC as iOS',()=>{
  for(const [ua,platform,touches,expected]of [
    ['Mozilla iPhone','iPhone',5,'ios'],['Mozilla iPad','iPad',5,'ios'],
    ['Mozilla Macintosh','MacIntel',5,'ios'],['Mozilla Macintosh','MacIntel',0,'desktop'],
    ['Mozilla Windows','Win32',10,'desktop'],['Mozilla Android','Linux armv8l',5,'android'],
  ]) assert.equal(brasilInstallPlatform(ua,platform,touches),expected);
});
test('Android and desktop invoke the native prompt immediately and consume its one-use event',async()=>{
  for(const platform of ['android','desktop']){
    let calls=0;
    const pending={current:{prompt:()=>{calls++;return Promise.resolve();},userChoice:Promise.resolve({outcome:'accepted'})}};
    const result=requestBrasilInstall(platform,pending);
    assert.equal(calls,1);assert.equal(pending.current,null);
    assert.equal(await requestBrasilInstall(platform,pending),'instructions');
    assert.equal(await result,'accepted');assert.equal(calls,1);
  }
});
test('iOS always uses instructions and never invokes a native prompt',async()=>{
  const pending={current:{prompt:()=>{assert.fail('Native prompt must not be invoked on iOS');},userChoice:Promise.resolve({outcome:'accepted'})}};
  assert.equal(await requestBrasilInstall('ios',pending),'instructions');
});
test('missing installation capability falls back without claiming the app was installed',async()=>{
  for(const platform of ['android','desktop']) assert.equal(await requestBrasilInstall(platform,{current:null}),'instructions');
});
test('dismissal is respected and an unusable event cannot be retried',async()=>{
  const dismissed={current:{prompt:async()=>{},userChoice:Promise.resolve({outcome:'dismissed'})}};
  assert.equal(await requestBrasilInstall('desktop',dismissed),'dismissed');assert.equal(dismissed.current,null);
  const failed={current:{prompt:async()=>{throw Error('Unavailable');},userChoice:Promise.resolve({outcome:'dismissed'})}};
  assert.equal(await requestBrasilInstall('android',failed),'unavailable');assert.equal(failed.current,null);
});
