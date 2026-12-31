// Builds the site into one file: node tools/build.js
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..'), at = f => path.join(root, f), read = f => fs.readFileSync(at(f), 'utf8');
require('./art.js');
const { T } = require('../src/text.js');
const code = f => read(f).replace(/^module\.exports[\s\S]*?;\n?$/m, '').replace(/^const .*require\(.*\n/gm, '').trimEnd();
const parts = [['drawings', 'src/art.js'], ['rules', 'src/rules.js'], ['words', 'src/text.js'], ['reading Ink', 'src/world.js'], ['screen', 'src/ui.js'], ['wallet and contract', 'src/net.js']];
const js = parts.map(([n, f]) => `// ==================== ${n} (${f})\n${code(f)}`).join('\n\n').replace('/*CHAINDATA*/null', () => JSON.stringify(require('./chaindata.js')()));
if (js.includes('</script')) throw Error('the code closes the script tag');
const words = html => html.replace(/(<(\w+)[^>]*\sdata-t="([\w.]+)"[^>]*>)(?=<\/\2>)/g, (_, open, tag, key) => open + key.split('.').reduce((o, k) => o[k], T));
fs.writeFileSync(at('index.html'), words(read('src/page.html')).replace('/*CODE*/', () => js));
console.log('index.html', (fs.statSync(at('index.html')).size / 1024).toFixed(0) + ' KB');
