import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { isDeepStrictEqual } from 'node:util';
import { pathToFileURL } from 'node:url';

// SHA-256 of JSON.stringify([title, url]) for registered entries. The public
// repository contains only the fingerprints and the currently listed rows.
const registered = new Set([
  '03623a208b47fee719dfe7543024d0f53e2d45d465fa7c7d21c3e5c3ccd009f7',
  '3beffa97aa132adf3d456db2487e808a4246440710a7c104c10116104047245d',
  '43ab9183297333e3caa6db73c83f4965625227ac9af66d549a619089e2872a43',
  '6f4e6dfacc15dbc8de7281704366b04bab88aa99e21ada6a3f9d11201d54222c',
  '7b1e700fc1d10de35b4865b79e75c982e7e2956bb084a102ff353a0df998b83e',
  '93de018bc4f2a64ec67fa6ee58b5fd4be6b92ed729bbe57ef103d6616cd92145',
]);

export function validateDirectory(data) {
  if (!Array.isArray(data?.sites) || Object.keys(data).length !== 1 || data.sites.length > registered.size)
    throw new Error('Invalid directory response');
  const seen = new Set();
  return {sites: data.sites.map(row => {
    if (Object.keys(row ?? {}).length !== 2 || typeof row.title !== 'string' ||
        typeof row.url !== 'string' || !/^https:\/\/(?:[a-z0-9-]+\.)+0xyihang\.com\/$/.test(row.url))
      throw new Error('Invalid directory entry');
    const {title,url} = row;
    const fingerprint = createHash('sha256').update(JSON.stringify([title,url])).digest('hex');
    if (!registered.has(fingerprint) || seen.has(url)) throw new Error('Unexpected directory entry');
    seen.add(url);
    return {title,url};
  })};
}

export async function refreshDirectory(path) {
  const origin = 'https://yihang-cycle.ecohou2017.chatgpt.site/api/public/subsites';
  const response = await fetch(origin, {
    headers: {Accept:'application/json'}, redirect:'error', credentials:'omit',
    cache:'no-store', signal:AbortSignal.timeout(15000),
  });
  if (response.status !== 200 || !/^application\/json(?:\s*;|$)/i.test(response.headers.get('Content-Type') || ''))
    throw new Error('Directory source did not return JSON (HTTP ' + response.status + ')');
  const current = validateDirectory(await response.json());
  let previous;
  try {
    previous = JSON.parse(await readFile(path, 'utf8'));
  } catch (error) {
    if (error.code !== 'ENOENT' && !(error instanceof SyntaxError)) throw error;
  }
  if (!isDeepStrictEqual(previous, current)) await writeFile(path, JSON.stringify(current) + '\n');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await refreshDirectory(process.argv[2]);
}
