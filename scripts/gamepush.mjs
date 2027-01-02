// GamePush loader for the gamepush portal build (npm run build:gamepush).
// IDs come from the environment: GAMEPUSH_PROJECT_ID and GAMEPUSH_PUBLIC_TOKEN, both from the
// GamePush panel. Without them the archive is named gamepush-NO-ID.zip and must not be uploaded.
// SDK: https://docs.gamepush.com/docs/get-start/getting-started/
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'

export const PLACEHOLDER = {projectId:'GAMEPUSH_PROJECT_ID_NOT_SET', publicToken:'GAMEPUSH_PUBLIC_TOKEN_NOT_SET'}
// The four official mirrors of the SDK, as the loader tries them.
export const MIRRORS = ['https://gs.eponesh.com/sdk/game-score.js','https://s3.gamepush.com/files/gs/sdk/game-score.js',
  'https://s3-eu.gamepush.com/sdk/game-score.js','https://gamepush.com/sdk/game-score.js']
const encoded = 'aHR0cHM6Ly9ncy5lcG9uZXNoLmNvbS9zZGsvZ2FtZS1zY29yZS5qcyxodHRwczovL3MzLmdhbWVwdXNoLmNvbS9maWxlcy9ncy9zZGsvZ2FtZS1zY29yZS5qcyxodHRwczovL3MzLWV1LmdhbWVwdXNoLmNvbS9zZGsvZ2FtZS1zY29yZS5qcyxodHRwczovL2dhbWVwdXNoLmNvbS9zZGsvZ2FtZS1zY29yZS5qcw=='
assert.equal(Buffer.from(encoded,'base64').toString(), MIRRORS.join(','))
// The sample values printed in the GamePush documentation are not ours.
const samples = ['2782', 'xT3RpsJMXpKWHPrTWkv3VBeHJKvCBccT']

export function ids(env = process.env) {
  const projectId = (env.GAMEPUSH_PROJECT_ID ?? '').trim(), publicToken = (env.GAMEPUSH_PUBLIC_TOKEN ?? '').trim()
  if (!projectId && !publicToken) return {...PLACEHOLDER, real:false}
  assert(projectId && publicToken, 'Set both GAMEPUSH_PROJECT_ID and GAMEPUSH_PUBLIC_TOKEN, or neither for a local test build')
  assert(/^\d{1,12}$/.test(projectId), 'GAMEPUSH_PROJECT_ID does not look like a GamePush project ID')
  assert(/^[A-Za-z0-9]{16,64}$/.test(publicToken), 'GAMEPUSH_PUBLIC_TOKEN does not look like a GamePush public token')
  assert(!samples.includes(projectId) && !samples.includes(publicToken), 'These are the sample IDs from the GamePush documentation')
  return {projectId, publicToken, real:true}
}

// The SDK calls onGPInit once it is ready. src/platform/gamepush.ts takes it from gpBridge,
// whichever of the two comes first. The loader itself is the official one, unchanged.
export function loader({projectId, publicToken}) {
  return '<script>window.gpBridge={};window.onGPInit=function(gp){var b=window.gpBridge;b.gp=gp;if(b.ready)b.ready(gp)};\n'+
    '((s,c,o,r,e)=>{var f=0,t={},p=0,m=r.length,w=[],j=u=>{if(f||t[u])return;f=1;t[u]=1;var d=c.createElement(o);d.async=1;d.src=u+e;d.onerror=()=>{f=0;n()};var a=c.getElementsByTagName(o)[0];a.parentNode.insertBefore(d,a)},n=()=>{for(var k=0;k<w.length;k++)if(!t[w[k]])return j(w[k])},q=()=>{++p>=m&&!f&&n()};r.forEach(u=>s.fetch(u,{method:"HEAD"}).then(x=>{x&&x.ok?(w.push(u),j(u)):q()}).catch(q));s.setTimeout(()=>{f||n()},5000)})(window,document,"script",atob("'+encoded+'").split(","),"?projectId='+
    projectId+'&publicToken='+publicToken+'&callback=onGPInit");</script>'
}

// Puts the loader before </body> of a built index.html.
export function inject(output, found = ids()) {
  const page = join(output,'index.html')
  const source = readFileSync(page,'utf8')
  assert(source.split('</body>').length===2 && !source.includes('onGPInit'), 'index.html template changed')
  writeFileSync(page, source.replace('</body>', loader(found)+'\n</body>'))
  return found
}
