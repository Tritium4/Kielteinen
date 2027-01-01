// Bundles src/ and assets/ into one self-contained index.html.
import { build } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const at = (p) => fileURLToPath(new URL(`../${p}`, import.meta.url));
const { outputFiles } = await build({ entryPoints: [at('src/main.js')], bundle: true, minify: true, format: 'iife', target: 'es2021', write: false, legalComments: 'none', loader: { '.glb': 'binary', '.exr': 'binary', '.mp3': 'binary' } });
const js = outputFiles[0].text.replace(/<\/script/g, '<\\/script');
const FONTS = [['Barlow Condensed', 600, 'barlow-condensed-latin-600-normal'], ['Barlow Condensed', 800, 'barlow-condensed-latin-800-normal'], ['Public Sans', 400, 'public-sans-latin-400-normal'], ['Public Sans', 700, 'public-sans-latin-700-normal'], ['Public Sans', 800, 'public-sans-latin-800-normal'], ['Courier Prime', 400, 'courier-prime-latin-400-normal'], ['Caveat', '400 700', 'caveat-latin-600-normal'], ['Homemade Apple', 400, 'homemade-apple-latin-400-normal']];
const css = FONTS.map(([f, w, n]) => `@font-face{font-family:"${f}";font-weight:${w};src:url(data:font/woff2;base64,${readFileSync(at(`assets/fonts/${n}.woff2`)).toString('base64')}) format("woff2")}`).join('\n');
const html = readFileSync(at('src/template.html'), 'utf8').replace('/*FONTS*/', () => css).replace('/*GAME*/', () => js);
writeFileSync(at('index.html'), html);
console.log(`index.html ${(html.length / 1048576).toFixed(2)} MB`);
