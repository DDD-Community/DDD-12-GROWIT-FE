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
