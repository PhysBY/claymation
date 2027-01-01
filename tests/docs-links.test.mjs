// The links between our Markdown files: every link or picture that isn't a web address points to a file in this
// repository, and a #heading at the end is there too. It never goes online.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const root = path.resolve(import.meta.dirname, '..');
// Git's own list, new files included: on a Mac or Windows the disk finds Fox.jpg under fox.jpg, and GitHub doesn't.
const files = new Set(execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], { cwd: root, encoding: 'utf8' })
  .split('\0').filter((f) => f && fs.existsSync(path.join(root, f))));
const folders = new Set(['.']);
for (const f of files) for (let d = path.posix.dirname(f); d !== '.'; d = path.posix.dirname(d)) folders.add(d);

function withoutFences(text) {
  let fence = null;
  return text.split(/\r?\n/).map((line) => {
    const mark = line.match(/^[\s>]*(?:(?:[-*+]|\d+\.)\s+)?(`{3,}|~{3,})(.*)$/);
    if (fence) {
      if (mark && mark[1].startsWith(fence) && !mark[2].trim()) fence = null;
      return '';
    }
    // A line such as ```code``` opens nothing.
    if (mark && !(mark[1][0] === '`' && mark[2].includes('`'))) { fence = mark[1]; return ''; }
    return line;
  }).join('\n').replace(/<!--[\s\S]*?-->/g, '');
}

function links(text) {
  const prose = withoutFences(text).replace(/(?<!`)(`+)(?!`)[\s\S]*?(?<!`)\1(?!`)/g, '``'), found = [];
  for (const m of prose.matchAll(/\]\(\s*(?:<([^>\n]*)>|((?:[^\s()]|\([^\s()]*\))+))(?:\s+(?:"[^"]*"|'[^']*'))?\s*\)/g)) found.push(m[1] ?? m[2]);
  for (const m of prose.matchAll(/^ {0,3}\[[^\]\n]+\]:\s*(?:<([^>\n]*)>|(\S+))/gm)) found.push(m[1] ?? m[2]);
  for (const [tag] of prose.matchAll(/<[a-z][^>]*>/gi)) {
    for (const [, name, , value] of tag.matchAll(/(?<![\w-])(src|href|srcset)\s*=\s*(["'])(.*?)\2/gis)) {
      // srcset is a list, and each picture may have a size after it: "a.webp 1x, b.webp 2x".
      if (name.toLowerCase() === 'srcset') found.push(...value.split(/,\s+/).map((s) => s.trim().split(/\s+/)[0]));
      else found.push(value.trim());
    }
  }
  return found;
}

// The names GitHub gives to headings: small letters of any alphabet, dashes for spaces, and -1, -2 on repeats.
function anchors(text) {
  const names = new Set(), seen = new Map(), body = withoutFences(text);
  const heads = [...body.matchAll(/^ {0,3}#{1,6}[ \t]+(.+?)(?:[ \t]+#+)?[ \t]*$/gm)].map((m) => m[1].replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1'));
  heads.push(...[...body.matchAll(/<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1>/gi)].map((m) => m[2].trim()));
  for (const head of heads) {
    const name = head.replace(/<[^>]+>/g, '').toLowerCase().replace(/[^\p{L}\p{M}\p{N}\p{Pc}\- ]/gu, '').replace(/ /g, '-');
    const n = seen.get(name) ?? 0; seen.set(name, n + 1);
    names.add(n ? `${name}-${n}` : name);
  }
  for (const m of body.matchAll(/<[a-z][^>]*?\s(?:id|name)\s*=\s*(["'])(.*?)\1/gi)) names.add(m[2]);
  return names;
}

const decode = (s) => { try { return decodeURIComponent(s); } catch { return s; } };

// What is wrong with a link in a file, or null.
function problem(from, link, read = (f) => fs.readFileSync(path.join(root, f), 'utf8')) {
  if (/^[a-z][a-z\d+.-]*:|^\/\//i.test(link)) return null;   // https:, mailto:, data: and the like
  const [, address, , heading] = link.match(/^([^?#]*)(\?[^#]*)?(?:#(.*))?$/s), file = decode(address);
  // GitHub reads a leading slash as the top of the repository.
  const target = !file ? from : path.posix.normalize(file.startsWith('/') ? `.${file}` : path.posix.join(path.posix.dirname(from), file)).replace(/(?<=.)\/$/, '');
  if (!files.has(target) && !folders.has(target)) return `${from}: ${link || '(empty link)'} -> there is no ${target}`;
  if (heading && target.endsWith('.md') && !anchors(read(target)).has(decode(heading))) return `${from}: ${link} -> ${target} has no heading #${decode(heading)}`;
  return null;
}

test('links and pictures in our Markdown files point to files and headings that are there', () => {
  const broken = [];
  let count = 0;
  for (const f of files) {
    if (!f.endsWith('.md')) continue;
    for (const link of links(fs.readFileSync(path.join(root, f), 'utf8'))) { count++; const p = problem(f, link); if (p) broken.push(p); }
  }
  assert.ok(count > 0, 'it found links to check');
  assert.deepEqual(broken, [], `broken links:\n${broken.join('\n')}`);
});

test('it reads Markdown and HTML links, and leaves code alone', () => {
  const text = [
    '[a](a.md) ![b](b.png "a title") [![c](c.png)](c.md#top) [d](<d e.md>) [e](e_(1).md)', '[ref]: f.md',
    '<img alt="x" src="g.webp"> <a', '  href=\'h.md\'>h</a> <source srcset="i.webp 1x, j.webp 2x">',
    '`[no](no.md)` ``a ` [no](no.md)``', '```md', '[no](no.md)', '```', '- ~~~', '  <img src="no.png">', '  ~~~', '<!-- [no](no.md) -->', '[k](k.md)',
  ].join('\n');
  assert.deepEqual(links(text).sort(), ['a.md', 'b.png', 'c.md#top', 'c.png', 'd e.md', 'e_(1).md', 'f.md', 'g.webp', 'h.md', 'i.webp', 'j.webp', 'k.md']);
});

test('a broken link is named with its file, and a good or outside one is not', () => {
  const page = () => '# What it is\n## `kit.sea()` & *more*\n## Twice\n## Twice\n## 粘土の作り方\n<a id="here"></a>\n```\n# not a heading\n```';
  const at = (link) => problem('docs/library.md', link, page);
  for (const link of ['https://example.com/no.md', 'mailto:a@example.com', 'data:image/png;base64,AA', '//example.com/x', '../README.md', '/README.md?plain=1', '../docs/', '..',
    '#what-it-is', '#kitsea--more', '#twice-1', '#here', '#粘土の作り方', '../README.md#%E7%B2%98%E5%9C%9F%E3%81%AE%E4%BD%9C%E3%82%8A%E6%96%B9']) assert.equal(at(link), null, link);
  assert.equal(at('gone.md'), 'docs/library.md: gone.md -> there is no docs/gone.md');
  assert.match(at('../readme.md'), /there is no readme\.md/, 'capitals count, as they do on GitHub');
  assert.match(at('../../outside.md'), /there is no/);
  for (const link of ['#twice-2', '#not-a-heading', '../README.md#gone']) assert.match(at(link), /has no heading #/, link);
});
