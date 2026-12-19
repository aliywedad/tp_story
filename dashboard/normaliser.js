// normaliser() : la même normalisation que prep.py (Python), réécrite en JavaScript.
// Sert à la recherche tolérante : on normalise ce que tape le bénévole, puis on le cherche
// dans la colonne `recherche` du catalogue, déjà normalisée par prep.py.
//   - NFKC (formes de présentation arabes -> lettres de base)
//   - suppression des voyelles (tashkil) et du tatweel
//   - أ إ آ ٱ -> ا ; ى -> ي ; ة -> ه ; ؤ -> و ; ئ -> ي
//   - ponctuation -> espace, espaces multiples -> un seul, minuscules
// Testée contre la version Python sur tout le catalogue : tests/test_normaliser.cjs
(function (racine) {
  const TASHKIL = /[\u0610-\u061A\u064B-\u065F\u0670\u0640]/g;
  function normaliser(texte) {
    let s = String(texte ?? '').normalize('NFKC');
    s = s.replace(TASHKIL, '');
    s = s.replace(/[أإآٱ]/g, 'ا');
    s = s.replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي');
    s = s.replace(/[^\p{L}\p{N}_\s]/gu, ' ');      // Python : [^\w\s]
    return s.replace(/\s+/g, ' ').trim().toLowerCase();
  }
  racine.normaliser = normaliser;
  if (typeof module !== 'undefined' && module.exports) module.exports = normaliser;
})(typeof window !== 'undefined' ? window : globalThis);
