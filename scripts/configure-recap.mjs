import { readFile, writeFile } from 'node:fs/promises';

let origin = process.env.RECAP_API_ORIGIN?.trim() || '';
if (origin) {
  const url = new URL(origin);
  if (url.protocol !== 'https:' || (origin !== url.origin && origin !== url.origin + '/')) {
    throw new Error('RECAP_API_ORIGIN must be an HTTPS origin, for example https://recap-api.grow-it.me.');
  }
  origin = url.origin;
}

await writeFile(
  new URL('../out/recap/js/api-config.js', import.meta.url),
  `export const recapApiOrigin = ${JSON.stringify(origin)};\n`,
);

const client = process.env.RECAP_ADSENSE_CLIENT?.trim() || '';
const slot = process.env.RECAP_ADSENSE_WAIT_SLOT?.trim() || '';
if (client && !/^ca-pub-\d{16}$/.test(client)) {
  throw new Error('RECAP_ADSENSE_CLIENT must be an AdSense publisher ID.');
}
if (slot && (!client || !/^\d+$/.test(slot))) {
  throw new Error('RECAP_ADSENSE_WAIT_SLOT requires a numeric ad unit ID and RECAP_ADSENSE_CLIENT.');
}
const reelsAd = client && slot ? { client, slot } : null;
await writeFile(
  new URL('../out/recap/js/reels-ad-config.js', import.meta.url),
  `export const reelsAd = ${JSON.stringify(reelsAd)};\n`,
);

if (client) {
  const adsTxt = new URL('../out/ads.txt', import.meta.url);
  const seller = `google.com, ${client.slice(3)}, DIRECT, f08c47fec0942fa0`;
  const existing = await readFile(adsTxt, 'utf8').catch((error) => {
    if (error.code !== 'ENOENT') throw error;
    return '';
  });
  if (!existing.split(/\r?\n/).some((line) => line.trim() === seller)) {
    const previous = existing.trimEnd();
    await writeFile(adsTxt, `${previous ? previous + '\n' : ''}${seller}\n`);
  }
}

if (process.env.NEXT_PUBLIC_RECAP_ENTRY_ENABLED === 'true') {
  const recapEntry = '/recap/index.html?intro=1';
  const entryPage = `<!doctype html>
<html lang="ko">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta http-equiv="refresh" content="0;url=${recapEntry}">
  <title>Growit Recap</title>
</head>
<body><a href="${recapEntry}">Growit Recap 열기</a></body>
</html>
`;
  await writeFile(new URL('../out/index.html', import.meta.url), entryPage);
}
