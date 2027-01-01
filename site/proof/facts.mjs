// Looks up what the README's gold line says: the version on npm, how often it was downloaded there in the last week, and
// how the last test run on main went. The Pages workflow runs it each time it publishes, and draw.mjs makes the pictures
// from the file.
//   GH_TOKEN=... GITHUB_REPOSITORY=owner/name node site/proof/facts.mjs facts.json
import fs from 'node:fs';

// `github(path)`, `npm(path)` and `downloads(path)` answer with JSON. npm counts downloads on a server of its own, and
// when that one is out the other facts still stand.
export async function facts(github, npm, downloads) {
  const { workflow_runs: runs } = await github('/actions/workflows/test.yml/runs?branch=main&event=push&status=completed&per_page=10');
  const run = runs.find((r) => ['success', 'failure'].includes(r.conclusion));
  const week = await downloads('point/last-week/claymation').then((d) => d.downloads ?? null, () => null);
  return { npm: (await npm('claymation/latest')).version, week, tests: run ? run.conclusion === 'success' : null };
}

if (import.meta.main ?? process.argv[1]?.endsWith('facts.mjs')) {
  const get = async (url, headers) => { const r = await fetch(url, { headers }); if (!r.ok) throw new Error(`${r.status} from ${url}`); return r.json(); };
  const github = (path) => get(`https://api.github.com/repos/${process.env.GITHUB_REPOSITORY || 'fournarin/claymation'}${path}`, process.env.GH_TOKEN ? { authorization: `Bearer ${process.env.GH_TOKEN}` } : {});
  fs.writeFileSync(process.argv[2], `${JSON.stringify(await facts(github, (path) => get(`https://registry.npmjs.org/${path}`), (path) => get(`https://api.npmjs.org/downloads/${path}`)))}\n`);
}
