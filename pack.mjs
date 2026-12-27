// Gets the site ready to publish. Cloudflare runs this by itself on every push (see wrangler.jsonc).
//
// An update takes about a minute to reach all of Cloudflare. In that minute a browser could get a
// new page with old code, and break. So every page goes out in one piece, with its own scripts and
// styles inside: it is either all old or all new. Whoever is already playing keeps the page they have.
//
// The result is in dist/. Never edit that: the files you edit are the ones next to this script.
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join, relative } from 'node:path';

const OUT = 'dist';
const PRIVATE = /^(\..*|node_modules|dist|server|test\.js|README\.md|wrangler\.jsonc|.*\.mjs)$/;   // never published
const slashes = path => path.replaceAll('\\', '/');

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT);
for (const name of readdirSync('.')) {
  if (!PRIVATE.test(name)) cpSync(name, join(OUT, name), { recursive: true, filter: from => !PRIVATE.test(from.split(/[\\/]/).at(-1)) });
}
const inside = folder => readdirSync(folder, { withFileTypes: true }).filter(f => !PRIVATE.test(f.name)).flatMap(f => f.isDirectory() ? inside(join(folder, f.name)) : [join(folder, f.name)]);
const files = inside('.'), pages = files.filter(file => file.endsWith('.html')), missing = files.filter(file => !existsSync(join(OUT, file)));
if (missing.length) throw new Error('Could not copy ' + missing.join(', '));
for (const page of pages) writeFileSync(join(OUT, page), pack(page));
writeFileSync(join(OUT, 'sw.js'), withFiles(readFileSync('sw.js', 'utf8')));
console.log(`Packed ${pages.length} pages into ${OUT}/`);

// Gives sw.js the list of what to save for playing without internet: everything a page can ask for.
// Left out: code that is already inside the pages, and what is of no use offline.
function withFiles(worker) {
  const useless = /^(owner|share)\/|^(404\.html|_headers)$|^home\/icon-|^thumbs\/.*\.mp4$|\/peerjs\.min\.js$|(?<!\.min)\.js$|\.(css|txt|webmanifest)$/, list = {};
  for (const file of files.map(slashes).filter(file => !useless.test(file)).sort()) {
    list['/' + file.replace(/(index)?\.html$/, '')] = createHash('sha256').update(readFileSync(join(OUT, file))).digest('hex').slice(0, 16);
  }
  const filled = worker.replace('const FILES = {};', () => `const FILES = ${JSON.stringify(list, null, 1)};`);
  if (filled === worker) throw new Error('sw.js has no list to fill in');
  return filled;
}

function pack(page) {
  const local = link => link.startsWith('/') ? link.slice(1) : slashes(join(dirname(page), link));
  const read = link => {
    if (!existsSync(local(link))) throw new Error(`${page} asks for ${link}, which does not exist`);
    return readFileSync(local(link), 'utf8');
  };
  const rules = createHash('sha256');   // the page's version: changes when the code of this game does

  let html = readFileSync(page, 'utf8').replace(/<link rel="stylesheet" href="([^"]+)">/g, (_, link) => {
    // A style sheet names its fonts and pictures from its own folder, so add that folder to the names.
    const folder = link.slice(0, link.lastIndexOf('/') + 1);
    const css = read(link).replace(/url\((['"]?)(?!data:|\/|https?:|#|['"])/g, (_, quote) => `url(${quote}${folder}`);
    return `<style>\n${css}</style>`;
  });
  html = html.replace(/<script( type="module")? src="([^"]+)"><\/script>/g, (tag, module, link) => {
    if (link.endsWith('.min.js')) return tag;   // big, and never changes under the same name
    const code = module ? withImports(local(link)) : read(link);
    if (/<\/script|<!--/i.test(code)) throw new Error(`${link} contains text that would end its script early`);
    if (!/(^|\/)(count|nickname|feedback|qr|qrcode)\.js$/.test(link)) rules.update(code.replaceAll('\r\n', '\n'));
    return `<script${module ?? ''} data-src="${link}">\n${code}\n//# sourceURL=${local(link)}\n</script>`;
  });
  const left = html.match(/<script[^>]* src="(?![^"]*\.min\.js")[^>]*>|<link[^>]*stylesheet[^>]*>/);
  if (left) throw new Error(`${page}: could not pack ${left[0]}`);
  return html.replace(/<html\b/, () => `<html data-version="${rules.digest('hex').slice(0, 10)}"`);
}

// Puts a module and the files it imports into one script. Each keeps a space of its own, so names never clash.
function withImports(file) {
  const names = new Map(), parts = [];
  const add = path => {
    if (names.has(path)) return names.get(path);
    const name = `part${names.size}`, shared = []; names.set(path, name);
    const body = readFileSync(path, 'utf8')
      .replace(/^import \{([^}]*)\} from '(\.[^']+)';/gm, (_, list, from) => `const {${list.replaceAll(' as ', ': ')}} = ${add(slashes(join(dirname(path), from)))};`)
      .replace(/^export (const|function|class) (\w+)/gm, (_, kind, what) => { shared.push(what); return `${kind} ${what}`; });
    if (/^\s*(import|export)\b(?!\()/m.test(body)) throw new Error(`${path}: an import or export that pack.mjs does not know`);
    parts.push(`const ${name} = (() => {\n${body}\nreturn { ${shared.join(', ')} };\n})();`);
    return name;
  };
  add(file);
  return parts.join('\n');
}
