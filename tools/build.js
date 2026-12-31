// Builds the site: node tools/build.js
// index.html          the whole site with the Ink game, one file to upload
// site/practice.html  practice only, no wallet
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..'), at = f => path.join(root, f), read = f => fs.readFileSync(at(f), 'utf8');
require('./art.js');
const { T } = require('../src/text.js');
const code = f => read(f).replace(/^module\.exports[\s\S]*?;\n?$/m, '').replace(/^const .*require\(.*\n/gm, '').trimEnd();
const words = html => html.replace(/(<(\w+)[^>]*\sdata-t="([\w.]+)"[^>]*>)(?=<\/\2>)/g, (_, open, tag, key) => open + key.split('.').reduce((o, k) => o[k], T));
function page(net) {
  let html = words(read('src/page.html'));
  html = net ? html.replace(/<!--\/?net-->/g, '') : html.replace(/<!--net-->[\s\S]*?<!--\/net-->\n?/g, '');
  const parts = [['drawings', 'src/art.js'], ['rules', 'src/rules.js'], ['words', 'src/text.js'], ['screen', 'src/ui.js'], ...(net ? [['Ink network', 'src/net.js']] : [])];
  let js = parts.map(([n, f]) => `// ==================== ${n} (${f})\n${code(f)}`).join('\n\n');
  if (net) js = js.replace('/*CHAINDATA*/null', () => JSON.stringify(require('./chaindata.js')()));
  if (js.includes('</script')) throw Error('the code closes the script tag');
  return html.replace('/*CODE*/', () => js);
}
fs.mkdirSync(at('site'), { recursive: true });
fs.writeFileSync(at('site/practice.html'), page(false));
fs.writeFileSync(at('index.html'), page(true));
for (const f of ['site/practice.html', 'index.html']) console.log(f, (fs.statSync(at(f)).size / 1024).toFixed(0) + ' KB');
