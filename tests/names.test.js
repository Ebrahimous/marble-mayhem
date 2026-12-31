// Which names the leaderboard refuses.
const test = require('node:test');
const assert = require('node:assert/strict');
require('./load');

const { isRude } = require('../src/names.js');
const { rank } = require('../src/boards.js');

test('offensive names are refused, also when they are disguised', () => {
  for (const name of [
    'fuck', 'FUCK you', 'xXfuckerXx', 'fuuuuck', 'f u c k', 'f.u.c.k', 'big_f_u_c_k', 'fu ck', 'fück', 'f\u200Buck', 'ｆｕｃｋ',
    'fuсk', 'f*ck', 'FuCk', 'sh1t', 'sh1t99', 'shit123', '$hit', 'b1tch', 'n1gg3r', 'a55', 'ass69', 'BigAss', 'Big Ass', 'Ass!', 'Hitler88',
    'كس', 'شرموطة', 'شـرمـوطة', 'قحبة', 'ka7ba', 'Sharmouta',
  ]) assert.ok(isRude(name), name);
});

test('real names and harmless words pass', () => {
  for (const name of [
    '', 'Player', 'Ebrahim', 'Sara', 'Omar!', 'Player 1', 'P4', 'A B', 'J.R.', '12345', '☺', 'Cassandra', 'Hassan', 'Hassan 77', 'Bassam', 'Hancock', 'Dickson',
    'Scunthorpe', 'Penistone', 'Yoshito', 'Matsushita', 'Fukuda', 'Nigel', 'Niger', 'Nigeria', 'Kike', 'Slutsky', 'Pornchai', 'Wankhede',
    'Therapist', 'Grape', 'Essex', 'Rabbit Chaser', 'Josh T', 'Class of 85', 'Assassin', 'Cocktail', 'Analyst', 'Document', 'Titania', 'Shiitake',
    'محمد', 'أحمد', 'فاطمة', 'نيك', 'زبيدة', 'كسرى', 'عبدالله', 'Сергей', 'Оксана', '田中', 'José', 'Zoë',
  ]) assert.ok(!isRude(name), name);
});

test('an offensive name in the database is not shown and takes no place', () => {
  const list = rank([{ name: 'Fuck', score: 9, at: 1 }, { name: 'Sara', score: 5, at: 2 }]);
  assert.deepEqual(list.map(e => e.name), ['Sara']);
});
