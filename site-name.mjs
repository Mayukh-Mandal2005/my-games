// Changes the site's name, and its address if you give one, everywhere they appear.
// Run it from the repository folder:
//   node site-name.mjs "New Name"
//   node site-name.mjs "New Name" https://new-address.com
import { readFileSync, writeFileSync } from 'node:fs';

const [name, address] = process.argv.slice(2);
if (!name || /[<>"&]/.test(name)) {
  console.error('Give the new name in quotes, without < > " or &:  node site-name.mjs "New Name"');
  process.exit(1);
}

const oldName = JSON.parse(readFileSync('site.webmanifest', 'utf8')).name;
const oldAddress = readFileSync('index.html', 'utf8').match(/rel="canonical" href="(.*?)\/"/)[1];

for (const file of ['index.html', '404.html', 'privacy.html', 'site.webmanifest', 'README.md', 'shared/daily.js', 'shared/test.js']) {
  let text = readFileSync(file, 'utf8').replaceAll(oldName, () => name);
  if (address) text = text.replaceAll(oldAddress, () => new URL(address).origin);
  writeFileSync(file, text);
}
console.log(`"${oldName}" is now "${name}"${address ? `, at ${new URL(address).origin}` : ''}.`);
