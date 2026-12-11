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
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="icon" href="/favicon-32.png" type="image/png" sizes="32x32">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<meta name="theme-color" content="#05080C">
${helmet}
<style>
html, body { margin: 0; height: 100%; overflow: hidden; background: #05080C; }
/* A fixed, clipped viewport stops the 1920px frame from widening the page on phones. */
#viewport { position: fixed; inset: 0; overflow: hidden; }
#stage { position: absolute; left: 0; top: 0; width: 1920px; height: 1080px; transform-origin: 0 0; }
#sizer { position: relative; width: 100%; height: 100%; overflow: hidden; }
/* Portrait phones: a narrow 744px-wide frame, stacked and scrolling. */
body.portrait #viewport { overflow-x: hidden; overflow-y: auto; -webkit-overflow-scrolling: touch; }
body.portrait #stage { width: 744px; height: auto; }
body.portrait #stage > div:has(> header) { width: 744px !important; height: auto !important; padding: 20px 24px 22px !important; gap: 20px !important; }
body.portrait #stage > div:has(> header) > header { height: auto !important; flex-wrap: wrap; row-gap: 14px !important; justify-content: flex-start !important; }
body.portrait #stage > div:has(> header) > header > div:first-child { display: contents !important; }
body.portrait #stage > div:has(> header) > header > div:first-child > :not(:first-child) { order: 2; }
body.portrait #stage > div:has(> header) > header > div:last-child { order: 1; margin-left: auto; }
body.portrait #stage > div:has(> header) > header > div:last-child > span:last-child { display: none; }
body.portrait #stage > div:has(> header) > header + div { flex-direction: column !important; gap: 22px !important; flex-grow: 0 !important; }
body.portrait section[aria-label="Map"] { width: auto !important; height: 860px; flex: none !important; }
body.portrait section[aria-label="Map"] > div[style*="width: 330px"] { display: none !important; }
body.portrait section[aria-label="Map"] > div[style*="top: 22px; right: 22px"] { top: auto !important; right: 22px !important; left: 22px !important; bottom: 84px !important; }
body.portrait section[aria-label="Map"] > div[style*="top: 22px; right: 22px"] > div:first-child { display: none; }
body.portrait section[aria-label="Map"] > div[style*="top: 22px; right: 22px"] > div:nth-of-type(2) { display: grid !important; grid-template-columns: repeat(4, auto); gap: 8px 14px !important; padding: 10px 14px !important; font-size: 12.5px !important; }
body.portrait section[aria-label="Map"] > div[style*="top: 22px; right: 22px"] > div:nth-of-type(2) > span { gap: 8px !important; white-space: nowrap; }
body.portrait section[aria-label="Map"] > div[style*="bottom: 22px"] > span { font-size: 12.5px !important; padding-left: 2px !important; padding-right: 2px !important; letter-spacing: 0 !important; }
body.portrait aside[aria-label="Metrics"] { flex: none !important; height: 920px; }
body.portrait #stage > div:has(> header) > footer { flex-wrap: wrap; white-space: normal !important; row-gap: 6px; }
</style>
</head>
<body>
<div id="viewport"><div id="sizer"><div id="stage"></div></div></div>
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
