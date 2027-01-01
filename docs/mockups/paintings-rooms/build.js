// Makes index.html, a mockup of four themed rooms for Paintings, out of page.html and rooms.js.
//   node docs/mockups/paintings-rooms/build.js
const fs = require('fs');
const path = require('path');
const read = name => fs.readFileSync(path.join(__dirname, name), 'utf8');
const font = name => `data:font/woff2;base64,${fs.readFileSync(path.join(__dirname, '../../../public/fonts', `${name}.woff2`)).toString('base64')}`;
const page = read('page.html').replace('DELA', () => font('dela')).replace('FAMILJEN', () => font('familjen')).replace('/* ROOMS */', () => read('rooms.js'));
fs.writeFileSync(path.join(__dirname, 'index.html'), page);
console.log(`index.html: ${Math.round(page.length / 1024)} KB`);
