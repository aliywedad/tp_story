// Vérifie que normaliser() en JavaScript donne exactement le même résultat que normaliser() de prep.py.
// Usage (depuis le dossier TP6) :
//   python3 tests/cas_normaliser.py > tests/cas_normaliser.json
//   node tests/test_normaliser.cjs
const path = require('path');
const normaliser = require(path.join(__dirname, '..', 'dashboard', 'normaliser.js'));
const cas = require(path.join(__dirname, 'cas_normaliser.json'));

let echecs = 0;
for (const [entree, attendu] of cas) {
  const obtenu = normaliser(entree);
  if (obtenu !== attendu) {
    if (echecs < 10) console.log('ÉCHEC', JSON.stringify(entree), '→', JSON.stringify(obtenu), 'attendu', JSON.stringify(attendu));
    echecs++;
  }
}
// Les cas exigés par le cahier des charges
const egal = (a, b) => { const ok = normaliser(a) === normaliser(b); if (!ok) echecs++; console.log(ok ? 'OK ' : 'ÉCHEC', a, '=', b); };
egal('أجاثا كريستى', 'اجاثا كريستي');
egal('اجاثا كريستى', 'أجاثا كريستي');
egal('الأَيَّام', 'الايام');
egal('مكتبة', 'مكتبه');

console.log(`${cas.length} cas comparés avec Python, ${echecs} échec(s)`);
process.exit(echecs ? 1 : 0);
