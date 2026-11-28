import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const root = fileURLToPath(new URL('../', import.meta.url));
const source = join(root, 'web_mystery_game');
const dist = join(root, 'dist');
const game = join(dist, 'web_mystery_game');
const introHtml = await readFile(join(source, 'intro.html'), 'utf8');
const policeHtml = await readFile(join(source, 'police.html'), 'utf8');
const sdkImport = "from '@66rpg/lumimaker-sdk'";

if (!policeHtml.includes(sdkImport)) throw new Error('The police page is missing its SDK import.');

const [bundle] = (await build({
  stdin: {
    contents: "export { default } from '@66rpg/lumimaker-sdk';",
    resolveDir: root,
  },
  bundle: true,
  format: 'esm',
  write: false,
})).outputFiles;

// The root entry also initializes the SDK's package-relative URLs in local preview.
const entryHtml = introHtml
  .replace(/href="(last_chat_history|search)\.html"/g, 'href="web_mystery_game/$1.html"')
  .replace('</head>', `  <script type="module">
    import sdk from './play-sdk.js';
    void sdk.ready().catch(() => {});
  </script>
</head>`);
const playablePoliceHtml = policeHtml.replace(sdkImport, "from '../play-sdk.js'");
const assetExtensions = new Set(['.html', '.json', '.jpg', '.jpeg', '.png', '.webp', '.gif']);

await rm(dist, { recursive: true, force: true });
await mkdir(dist);
await cp(source, game, {
  recursive: true,
  filter: path => path === source || path === join(source, 'pics')
    || assetExtensions.has(extname(path).toLowerCase()),
});

await Promise.all([
  writeFile(join(dist, 'index.html'), entryHtml),
  writeFile(join(game, 'police.html'), playablePoliceHtml),
  writeFile(join(dist, 'play-sdk.js'), bundle.contents),
]);

console.log('Built the Lumi game in dist/.');
