import { build } from 'esbuild'
import fs from 'node:fs'
import { gzipSync } from 'node:zlib'
const { outputFiles } = await build({
  entryPoints: ['src/game.js'],
  bundle: true,
  write: false,
  minify: true,
  legalComments: 'none',
  target: 'es2020',
})
const read = (f) => fs.readFileSync(f, 'utf8')
const font = fs
  .readFileSync('node_modules/@fontsource/jersey-10/files/jersey-10-latin-400-normal.woff2')
  .toString('base64')
const license = ['three', '@fontsource/jersey-10']
  .map((p) => read('node_modules/' + p + '/LICENSE'))
  .join('\n')
// Bundle in memory so only the compact, self-contained page is published.
const packed = gzipSync(outputFiles[0].contents, { level: 9 }).toString('base64')
const loader = `(async()=>{
 const data=Uint8Array.from(atob('${packed}'),c=>c.charCodeAt(0));
 const stream=new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'));
 const script=document.createElement('script');
 script.textContent=await new Response(stream).text();
 document.body.appendChild(script);
})().catch(()=>document.getElementById('loading').textContent='Open this file in a current version of Chrome, Firefox, Edge or Safari.')`
const html = read('src/index.html.in')
  .replace('@FONT@', font)
  .replace('@GAME@', () => loader)
  .replace('@LICENSE@', () => license)
fs.mkdirSync('dist', { recursive: true })
fs.writeFileSync('dist/index.html', html)
console.log('Built dist/index.html', Buffer.byteLength(html), 'bytes')
