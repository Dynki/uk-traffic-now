// Turns the generated design file (map/build/Main.dc.html) into the standalone page public/index.html.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = fs.readFileSync(path.join(root, 'map/build/Main.dc.html'), 'utf8');

const helmet = src.match(/<helmet>([\s\S]*?)<\/helmet>/)[1].trim();
const body = src.match(/<x-dc>([\s\S]*?)<\/x-dc>/)[1].replace(/<helmet>[\s\S]*?<\/helmet>/, '').trim();
const sm = src.match(/<script type="text\/x-dc" data-dc-script data-props='([^']*)'>([\s\S]*?)<\/script>/);
const spec = JSON.parse(sm[1]);
const defaults = Object.fromEntries(Object.entries(spec).map(([k, v]) => [k, v.default]));
const script = sm[2].trim();
if (/<\/script/i.test(script)) throw new Error('page script contains </script');

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>UK Traffic Now</title>
${helmet}
<style>
html, body { height: 100%; overflow: hidden; background: #05080C; }
#stage { position: absolute; left: 0; top: 0; width: 1920px; height: 1080px; transform-origin: 0 0; }
</style>
</head>
<body>
<div id="stage"></div>
<template id="tpl">
${body}
</template>
<script>window.DC_DEFAULTS = ${JSON.stringify(defaults)};</script>
<script src="/runtime.js"></script>
<script>
${script}
</script>
<script src="/live.js"></script>
<script src="/audio.js"></script>
<script>DC.boot(); LiveData.start(); Soundtrack.start();</script>
</body>
</html>
`;
fs.writeFileSync(path.join(root, 'public/index.html'), html);
console.log('public/index.html', (html.length / 1024).toFixed(0) + ' KB');
