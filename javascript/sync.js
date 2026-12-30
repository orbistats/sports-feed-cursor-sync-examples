import { readFile, writeFile, rename } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

export function apply(state, page) {
  for (const m of page.messages ?? []) {
    const key = `${m.data.orbistatsId}:${m.data.dataType}`;
    const order = m.version ?? m.id;
    if (state.records[key] && order <= state.records[key].order) continue;   // duplicate or stale
    state.records[key] = { order, data: m.data };
  }
  state.cursor = page.cursor ?? state.cursor;
  return state;
}

async function save(state) {                       // data and cursor are committed together
  await writeFile('state.tmp', JSON.stringify(state));
  await rename('state.tmp', 'state.json');
}

async function main() {
  const { ORBISTATS_BASE_URL: base, ORBISTATS_KEY: key } = process.env;
  let state = { cursor: 0, records: {} };
  if (!base || !key) {                             // demo mode
    for (const p of JSON.parse(await readFile(new URL('../sample-data/pages.json', import.meta.url)))) apply(state, p);
    return console.log(JSON.stringify(state, null, 2));
  }
  try { state = JSON.parse(await readFile('state.json', 'utf8')); }
  catch (e) { if (e.code !== 'ENOENT') throw e; }  // never overwrite unreadable state
  let wait = 5000;
  for (;;) {
    let full = false;
    try {
      const res = await fetch(`${base}/api/customer/provider-data?limit=1000&since=${state.cursor}`,
        { headers: { 'X-Customer-Key': key }, signal: AbortSignal.timeout(15000) });
      if ([401, 403].includes(res.status)) { console.error(`HTTP ${res.status}: check your key`); process.exit(1); }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const page = await res.json();
      await save(apply(state, page));
      full = page.messages?.length === 1000;       // more backlog waiting
      console.log('cursor', state.cursor);
      wait = 5000;
    } catch (e) { console.error(e.message); wait = Math.min(wait * 2, 60000); }
    if (!full) await new Promise(r => setTimeout(r, wait));
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
