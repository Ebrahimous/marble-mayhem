// Makes index.html, a mockup of the Paintings mode you can play, out of page.html, app.js,
// pictures.js and the game's own rules, marbles and sounds.
//   node docs/mockups/paintings/build.js
const fs = require('fs');
const path = require('path');
const babel = require('@babel/core');

const root = path.join(__dirname, '..', '..', '..');
const modules = {
  'react-native': 'exports.Dimensions = { get: () => ({ width: 390, height: 844 }) };',
  // Nothing is kept: the mockup never touches a saved game.
  '@react-native-async-storage/async-storage': 'exports.__esModule = true; exports.default = { getItem: async () => null, setItem: async () => {} };',
};
function add(file) {
  const id = path.relative(root, file).replace(/\\/g, '/');
  if (modules[id]) return id;
  modules[id] = ' ';
  let { code } = babel.transformFileSync(file, {
    babelrc: false, configFile: false, compact: false, plugins: [require.resolve('@babel/plugin-transform-modules-commonjs')],
  });
  code = code.replace(/require\("(\.[^"]+)"\)/g, (_, to) => `require("${add(path.resolve(path.dirname(file), /\.js$/.test(to) ? to : `${to}.js`))}")`);
  modules[id] = code;
  return id;
}
const start = add(path.join(__dirname, 'app.js'));
const font = name => `data:font/woff2;base64,${fs.readFileSync(path.join(root, 'public/fonts', `${name}.woff2`)).toString('base64')}`;
const script = `{ const made = {}, all = {\n${Object.entries(modules).map(([id, code]) => `${JSON.stringify(id)}(exports, require) {\n${code}\n}`).join(',\n')}\n};
const load = (id) => { if (!made[id]) { made[id] = {}; all[id](made[id], load); } return made[id]; };
load(${JSON.stringify(start)}); }`.replace(/<\/script/g, '<\\/script');
const page = fs.readFileSync(path.join(__dirname, 'page.html'), 'utf8')
  .replace('DELA', () => font('dela')).replace('FAMILJEN', () => font('familjen')).replace('/* SCRIPT */', () => script);
fs.writeFileSync(path.join(__dirname, 'index.html'), page);
console.log(`index.html: ${Math.round(page.length / 1024)} KB`);
