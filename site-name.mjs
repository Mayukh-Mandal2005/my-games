// Changes the site's name, and its address if you give one, everywhere they appear.
// Run it from the repository folder:
//   node site-name.mjs "New Name"
//   node site-name.mjs "New Name" https://new-address.com
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';

const [name, address] = process.argv.slice(2);
if (!name || /[<>"&]/.test(name)) {
  console.error('Give the new name in quotes, without < > " or &:  node site-name.mjs "New Name"');
  process.exit(1);
}

const oldName = JSON.parse(readFileSync('site.webmanifest', 'utf8')).name;
const oldAddress = readFileSync('index.html', 'utf8').match(/rel="canonical" href="(.*?)\/"/)[1];

const change = (text) => {
  text = text.replaceAll(oldName, () => name);
  return address ? text.replaceAll(oldAddress, () => new URL(address).origin) : text;
};

for (const file of ['index.html', '404.html', 'privacy.html', 'site.webmanifest', 'README.md', 'pile-up/config.js', 'pile-up/README.md']) {
  writeFileSync(file, change(readFileSync(file, 'utf8')));
}
// In a game's page only the link preview names the site, so only those lines are touched.
// The pictures in share/ don't show the name, so they stay as they are.
for (const folder of readdirSync('.')) {
  const file = `${folder}/index.html`;
  if (existsSync(file)) writeFileSync(file, readFileSync(file, 'utf8').replace(/<meta property="og:.*/g, change));
}
console.log(`"${oldName}" is now "${name}"${address ? `, at ${new URL(address).origin}` : ''}.`);
