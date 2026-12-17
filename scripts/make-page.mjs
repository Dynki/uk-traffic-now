// Builds a channel's standalone page: channels/<name>/<source> (a design file) → public/<name>/index.html.
// Usage: node scripts/make-page.mjs [channel ...]   (no arguments = every channel)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const all = fs.readdirSync(path.join(root, 'channels')).filter((d) => fs.existsSync(path.join(root, 'channels', d, 'page.mjs')));
const names = process.argv.slice(2).length ? process.argv.slice(2) : all;

for (const name of names) {
  const dir = path.join(root, 'channels', name);
  const cfg = (await import(pathToFileURL(path.join(dir, 'page.mjs')).href)).default;
  const src = fs.readFileSync(path.join(dir, cfg.source), 'utf8');

  const helmet = src.match(/<helmet>([\s\S]*?)<\/helmet>/)[1].trim();
  const body = src.match(/<x-dc>([\s\S]*?)<\/x-dc>/)[1].replace(/<helmet>[\s\S]*?<\/helmet>/, '').trim();
  const sm = src.match(/<script type="text\/x-dc" data-dc-script data-props='([^']*)'>([\s\S]*?)<\/script>/);
  const spec = JSON.parse(sm[1]);
  const defaults = Object.fromEntries(Object.entries(spec).map(([k, v]) => [k, v.default]));
  const script = sm[2].trim();
  if (/<\/script/i.test(script)) throw new Error(`${name}: page script contains </script`);

  // Absolute paths, so the page works both at /<name>/ and when rewritten to / (see vercel.json).
  const base = `/${name}/`;
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${cfg.title}</title>
<link rel="icon" href="${base}favicon.svg" type="image/svg+xml">
<link rel="icon" href="${base}favicon-32.png" type="image/png" sizes="32x32">
<link rel="apple-touch-icon" href="${base}apple-touch-icon.png">
<meta name="theme-color" content="${cfg.themeColor}">
${helmet}
<style>
html, body { margin: 0; height: 100%; overflow: hidden; background: ${cfg.themeColor}; }
/* A fixed, clipped viewport stops the 1920px frame from widening the page on phones. */
#viewport { position: fixed; inset: 0; overflow: hidden; }
#stage { position: absolute; left: 0; top: 0; width: 1920px; height: 1080px; transform-origin: 0 0; }
#sizer { position: relative; width: 100%; height: 100%; overflow: hidden; }
/* Portrait phones: a narrow 744px-wide frame, stacked and scrolling. */
body.portrait #viewport { overflow-x: hidden; overflow-y: auto; -webkit-overflow-scrolling: touch; }
body.portrait #stage { width: 744px; height: auto; }
${(cfg.portraitCss || '').trim()}
</style>
</head>
<body>
<div id="viewport"><div id="sizer"><div id="stage"></div></div></div>
<template id="tpl">
${body}
</template>
<script>window.DC_DEFAULTS = ${JSON.stringify(defaults)};</script>
<script src="/core/runtime.js"></script>
<script>
${script}
</script>
<script src="/core/sound.js"></script>
${cfg.scripts.map((s) => `<script src="${base}${s}"></script>`)
  .concat((cfg.modules || []).map((s) => `<script type="module" src="${base}${s}"></script>`)).join('\n')}
<script>DC.boot(); ${cfg.boot}</script>
</body>
</html>
`;
  fs.mkdirSync(path.join(root, 'public', name), { recursive: true });
  fs.writeFileSync(path.join(root, 'public', name, 'index.html'), html);
  console.log(`public/${name}/index.html`, (html.length / 1024).toFixed(0) + ' KB');
}
