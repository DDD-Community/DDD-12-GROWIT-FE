import { writeFile } from 'node:fs/promises';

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
  await Promise.all(
    ['index.html', 'home/index.html', 'login/index.html', 'login/email/index.html'].map((route) =>
      writeFile(new URL(`../out/${route}`, import.meta.url), entryPage),
    ),
  );
}
