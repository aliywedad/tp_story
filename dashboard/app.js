// Tableau de bord de la bibliothèque Iqraa Ma3i (اقرأ معي) — TP 6, chemin B (React + D3, sans compilation).
// Auteur : Aliyine Sidahmed Wedad (22086) · DEML 2026–2027
//
// Principe : un seul composant parent (App) tient l'état ; les vues le lisent et ne se parlent jamais.
// D3 calcule (échelles, formats, agrégats), React dessine. Toutes les phrases-titres sont calculées à partir
// des tables de data/ : quand prep.py régénère les tables, le tableau de bord suit sans retouche du code.
'use strict';

const { useState, useEffect, useMemo, useRef, useCallback, useLayoutEffect } = React;
const html = htm.bind(React.createElement);

// =====================================================================================  charte
const C = {
  petrole: '#284a5d', clair: '#bfd7e3', clair2: '#eef4f7', moyen: '#6f9bb3', fonce: '#0f2a38',
  alerte: '#b91c1c', bord: '#e2e8f0', texte: '#020817', texte2: '#64748b', fond: '#f8fafc',
};
const FAMILLES = [
  ['أدب', '#285e8c'], ['علوم شرعية', '#3a9a7e'], ['علوم إنسانية واجتماعية', '#c27c2c'],
  ['تنمية بشرية', '#a63d50'], ['كتب بلغات أجنبية', '#8e78bf'], ['مراجع ومتنوعات', '#8a96a3'],
];
const COUL_FAM = Object.fromEntries(FAMILLES);
const coulFam = f => COUL_FAM[f] || '#8a96a3';
const SEQ = d3.piecewise(d3.interpolateRgb, [C.clair2, C.clair, C.moyen, C.petrole, C.fonce]);
// v >= 1 -> une teinte de la gamme séquentielle (v = 0 est traité à part par chaque vue)
const sequentiel = max => v => SEQ(0.12 + 0.88 * Math.min(1, v / Math.max(1, max)));
const texteSur = (v, max) => (0.12 + 0.88 * v / Math.max(1, max)) > 0.55 ? '#fff' : C.texte;

// En contexte rtl, text-anchor="start" place le bord DROIT du texte en x, "end" son bord GAUCHE.
const A_DROITE = 'start', A_GAUCHE = 'end', A_MILIEU = 'middle';

// =====================================================================================  nombres
// Chiffres 0–9, milliers séparés par une espace fine insécable (4 047), virgule décimale partout,
// % avec une décimale au plus. Chaque nombre est isolé (LRI…PDI) pour que l'algorithme bidi
// ne retourne pas « 4 047 » en « 047 4 » au milieu d'une phrase arabe.
const LOC = d3.formatLocale({ decimal: ',', thousands: '\u00A0', grouping: [3], currency: ['', ''], percent: '%', minus: '−' });
const iso = s => '\u2066' + s + '\u2069';
const fN = v => iso(LOC.format(',d')(Math.round(v)));
const fD1 = v => iso(LOC.format(',.1f')(v));
const fD2 = v => iso(LOC.format(',.2f')(v));
const fP = v => iso(LOC.format('.1~%')(v));
const fVar = v => iso((v > 0 ? '+' : '') + LOC.format('.0%')(v));
const fPts = v => iso((v > 0 ? '+' : '') + LOC.format(',.1f')(v));
const MOIS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
const fMois = m => `${MOIS[+m.slice(5, 7) - 1]} ${iso(m.slice(0, 4))}`;             // '2024-02' -> فبراير 2024
const fDate = d => `${iso(+d.slice(8, 10))} ${MOIS[+d.slice(5, 7) - 1]} ${iso(d.slice(0, 4))}`;
const pluriel = (n, un, plusieurs) => `${fN(n)} ${n === 1 ? un : plusieurs}`;
const compte = (n, un, deux, plusieurs) => (n === 1 ? un : n === 2 ? deux : `${fN(n)} ${plusieurs}`);
const couper = (s, n) => (s && s.length > n ? s.slice(0, Math.max(1, n - 1)) + '…' : s || '');
const largeurTexte = (s, px = 12.5) => String(s).replace(/[\u2066-\u2069]/g, '').length * px * 0.6 + 6;

// =====================================================================================  données
const TABLES = ['chiffres_cles', 'categories_usage', 'familles', 'langues', 'auteurs_top', 'prets_mois', 'prets_jour',
  'prets_jour_semaine', 'durees', 'durees_tranches', 'exemplaires', 'exemplaires_distribution', 'series', 'catalogue',
  'anomalies', 'anomalies_par_categorie', 'journal_nettoyage'];
const nb = v => (v === '' || v == null ? NaN : +v);
const vrai = v => v === true || v === 'True' || v === 'true' || v === '1';
const nums = (rows, cols) => { rows.forEach(r => cols.forEach(c => { if (c in r) r[c] = nb(r[c]); })); return rows; };

async function charger() {
  // Lecture en TEXTE (pas d'autoType) : une cote 840.10 doit rester 840.10. Les nombres sont convertis colonne par colonne.
  const t = await Promise.all(TABLES.map(n => d3.csv(`data/${n}.csv`, { cache: 'no-cache' })));
  const T = Object.fromEntries(TABLES.map((n, i) => [n, t[i]]));

  const cc = {};
  T.chiffres_cles.forEach(r => { cc[r.indicateur] = r.indicateur === 'date_donnees' ? r.valeur : nb(r.valeur); cc['lib_' + r.indicateur] = r.libelle_ar; });

  const cu = nums(T.categories_usage, ['livres', 'prets', 'prets_2024', 'prets_2025', 'prets_2026', 'titres', 'auteurs', 'a_verifier',
    'part_arabe', 'prets_par_livre', 'part_fonds', 'part_prets', 'ecart_points', 'prets_mois_2024', 'prets_mois_2025', 'prets_mois_2026', 'pct_a_verifier']);
  const pm = nums(T.prets_mois, ['prets', 'mois_num', 'moyenne_3_mois']);
  pm.forEach(r => { r.mois_incomplet = vrai(r.mois_incomplet); });
  const pj = nums(T.prets_jour, ['prets']);
  pj.forEach(r => { r.jour_sans_pret = vrai(r.jour_sans_pret); });
  const catalogue = nums(T.catalogue, ['exemplaires_du_titre']);
  catalogue.forEach(r => {
    r.a_verifier = vrai(r.a_verifier);
    r._titre = normaliser(r.titre_oeuvre || r.title);
    r._auteur = normaliser(r.author) + ' ' + normaliser(r.auteur_reference);
    r._num = nb(r.numero);
  });
  const apc = T.anomalies_par_categorie;
  const motifsFr = apc.columns.filter(c => c !== 'categorie_ar' && c !== 'aucune');
  nums(apc, motifsFr.concat(['aucune']));
  const anomalies = T.anomalies;
  const motifAr = {};
  catalogue.forEach(r => { if (r.motif_verification) motifAr[r.motif_verification] = r.motif_ar; });

  const annees = [...new Set(pm.map(r => r.annee))].sort();
  const D = {
    cc, cu, pm, pj, catalogue, anomalies, apc, motifsFr, motifAr, annees,
    familles: nums(T.familles, ['livres', 'prets', 'part_fonds', 'part_prets', 'prets_par_livre']),
    langues: nums(T.langues, ['livres', 'part']),
    auteurs: nums(T.auteurs_top, ['exemplaires', 'titres']),
    pjs: nums(T.prets_jour_semaine, ['prets', 'jours', 'jours_avec_pret', 'moyenne_par_jour_avec_pret', 'ordre']).sort((a, b) => a.ordre - b.ordre),
    durees: nums(T.durees, ['jours', 'prets']),
    tranches: nums(T.durees_tranches, ['prets', 'part']),
    exemplaires: nums(T.exemplaires, ['exemplaires']),
    expDist: nums(T.exemplaires_distribution, ['titres']),
    series: nums(T.series, ['nb_presents', 'dernier', 'nb_manquants']).map(r => ({ ...r, complete: vrai(r.complete) })),
    journal: T.journal_nettoyage,
    date: cc.date_donnees,
    moy: cc.prets_par_livre,
  };
  D.anN = annees[annees.length - 1];
  D.anN1 = annees[annees.length - 2];
  D.anneeIncomplete = pm.some(r => r.mois_incomplet) ? (pm.find(r => r.mois_incomplet).annee) : null;
  D.categoriesAr = cu.map(r => r.categorie_ar);
  D.famDeCat = Object.fromEntries(cu.map(r => [r.categorie_ar, r.famille_ar]));
  return D;
}

// =====================================================================================  utilitaires de vue
function useLargeur() {
  const ref = useRef(null);
  const [w, setW] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current; if (!el) return;
    setW(el.clientWidth);
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w];
}

// Une carte : un titre-phrase qui donne la réponse, une ligne de lecture, la vue, une note.
function Vue({ titre, sous, note, children, cls = 'l12', legende }) {
  return html`<section className=${'carte ' + cls}>
    <h2>${titre}</h2>
    ${sous ? html`<p className="sous">${sous}</p>` : null}
    ${legende || null}
    ${children}
    ${note ? html`<p className="note">${note}</p>` : null}
  </section>`;
}

// Un graphique SVG à la largeur de son conteneur ; `min` force un défilement horizontal sur petit écran.
function Graphe({ rendu, min = 0, label }) {
  const [ref, w] = useLargeur();
  const larg = Math.max(w, min);
  return html`<div className=${'vue' + (min > w ? ' defile' : '')} ref=${ref} role="img" aria-label=${label || ''}>
    ${w > 0 ? rendu(larg) : null}
  </div>`;
}

function LegendeFamilles({ S, ui, familles }) {
  const liste = familles || FAMILLES.map(f => f[0]);
  return html`<div className="legende" aria-label="العائلات">
    ${liste.map(f => html`<button key=${f} aria-pressed=${S.famille === f} onClick=${() => ui.choisirFamille(f)}>
      <i style=${{ background: coulFam(f) }}></i>${f}</button>`)}
  </div>`;
}

// =====================================================================================  graphiques génériques
// Barres horizontales de droite à gauche : étiquette à droite, barre qui pousse vers la gauche, valeur au bout.
function BarresH({ rows, etiquette, valeur, texteValeur, couleur, surClic, attenue, infobulle, ui, refLigne,
  hauteur = 24, propEtq = 0.4, maxEtq = 200, sousEtq, w }) {
  const labW = Math.min(maxEtq, Math.max(90, w * propEtq));
  const valW = 70;
  const haut = refLigne ? 22 : 4;
  const H = haut + rows.length * hauteur + 4;
  const xr = w - labW - 8;
  const x = d3.scaleLinear().domain([0, d3.max(rows, valeur) || 1]).range([0, Math.max(10, xr - valW)]);
  // avec une sous-étiquette : l'étiquette prend la partie droite, la sous-étiquette la partie gauche (collée à la barre)
  const nChars = Math.floor((sousEtq ? labW * 0.58 : labW) / 6.6);
  const nSous = Math.floor(labW * 0.4 / 6.8);
  return html`<svg width=${w} height=${H}>
    ${rows.map((r, i) => {
      const y = haut + i * hauteur, v = valeur(r), bx = xr - x(v);
      const att = attenue && attenue(r);
      return html`<g key=${i} className=${surClic ? 'cliquable' : ''} opacity=${att ? 0.28 : 1}
          onClick=${surClic ? () => surClic(r) : null}
          onMouseMove=${infobulle ? e => ui.tip(e, ...infobulle(r)) : null} onMouseLeave=${infobulle ? ui.tipOff : null}>
        <rect x=${0} y=${y} width=${w} height=${hauteur} fill="transparent" />
        <text className="etq" x=${w} y=${y + hauteur / 2} dy="0.35em" textAnchor=${A_DROITE}>${couper(etiquette(r), nChars)}</text>
        ${sousEtq ? html`<text className="lib" x=${xr + 6} y=${y + hauteur / 2} dy="0.35em" textAnchor=${A_GAUCHE}>${couper(sousEtq(r), nSous)}</text>` : null}
        <rect x=${bx} y=${y + 3} width=${Math.max(0, x(v))} height=${hauteur - 6} rx="2" fill=${couleur(r, i)} />
        <text className="val" x=${bx - 5} y=${y + hauteur / 2} dy="0.35em" textAnchor=${A_DROITE}>${texteValeur ? texteValeur(r) : fN(v)}</text>
      </g>`;
    })}
    ${refLigne ? html`<g>
      <line x1=${xr - x(refLigne.valeur)} x2=${xr - x(refLigne.valeur)} y1=${14} y2=${H} stroke=${C.texte} strokeDasharray="4 3" />
      <text className="annot" x=${xr - x(refLigne.valeur)} y=${10} textAnchor=${A_MILIEU}>${refLigne.libelle}</text>
    </g>` : null}
  </svg>`;
}

// Barres verticales (ordre de lecture de droite à gauche).
function BarresV({ rows, etiquette, valeur, couleur, texteValeur, w, H = 220, infobulle, ui, motif }) {
  const m = { h: 22, b: 30 };
  const x = d3.scaleBand().domain(rows.map((r, i) => i)).range([w, 0]).padding(0.22);
  const y = d3.scaleLinear().domain([0, d3.max(rows, valeur) || 1]).nice().range([H - m.b, m.h]);
  return html`<svg width=${w} height=${H}>
    <line x1=${0} x2=${w} y1=${H - m.b} y2=${H - m.b} stroke=${C.bord} />
    ${rows.map((r, i) => html`<g key=${i} onMouseMove=${infobulle ? e => ui.tip(e, ...infobulle(r)) : null} onMouseLeave=${infobulle ? ui.tipOff : null}>
      <rect x=${x(i)} y=${y(valeur(r))} width=${x.bandwidth()} height=${H - m.b - y(valeur(r))} rx="2" fill=${couleur(r, i)} />
      <text className="val" x=${x(i) + x.bandwidth() / 2} y=${y(valeur(r)) - 6} textAnchor=${A_MILIEU}>${texteValeur ? texteValeur(r) : fN(valeur(r))}</text>
      <text className="etq" x=${x(i) + x.bandwidth() / 2} y=${H - m.b + 19} textAnchor=${A_MILIEU}>${etiquette(r)}</text>
    </g>`)}
  </svg>`;
}

// =====================================================================================  PAGE 1 · الملخص
function Sparkline({ D, w }) {
  const H = 90, pm = D.pm;
  const x = d3.scalePoint().domain(pm.map(r => r.mois)).range([w - 6, 6]);
  const y = d3.scaleLinear().domain([0, d3.max(pm, r => r.prets)]).range([H - 24, 8]);
  const complets = pm.filter(r => !r.mois_incomplet);
  const ligne = d3.line().x(r => x(r.mois)).y(r => y(r.prets)).curve(d3.curveMonotoneX);
  const inc = pm.find(r => r.mois_incomplet);
  const dernierComplet = complets[complets.length - 1];
  const rec = pm.reduce((a, b) => (b.prets > a.prets ? b : a));
  return html`<svg width=${w} height=${H}>
    <path d=${d3.area().x(r => x(r.mois)).y0(H - 24).y1(r => y(r.prets)).curve(d3.curveMonotoneX)(complets)} fill=${C.clair2} />
    <path d=${ligne(complets)} fill="none" stroke=${C.petrole} strokeWidth="2.2" />
    ${inc ? html`<path d=${ligne([dernierComplet, inc])} fill="none" stroke=${C.alerte} strokeWidth="2" strokeDasharray="3 3" />
      <circle cx=${x(inc.mois)} cy=${y(inc.prets)} r="3.5" fill="#fff" stroke=${C.alerte} strokeWidth="2" />` : null}
    <circle cx=${x(rec.mois)} cy=${y(rec.prets)} r="3.5" fill=${C.petrole} />
    <text className="lib" x=${w - 2} y=${H - 6} textAnchor=${A_DROITE}>${fMois(pm[0].mois)}</text>
    <text className=${inc ? 'annot-alerte' : 'lib'} x=${2} y=${H - 6} textAnchor=${A_GAUCHE}>${fMois(pm[pm.length - 1].mois)}${inc ? ' (غير مكتمل)' : ''}</text>
  </svg>`;
}

function Tuile({ chiffre, libelle, contexte, alerte, principale, fleche }) {
  return html`<div className=${'tuile' + (principale ? ' principale' : '')}>
    <div className=${'chiffre' + (alerte ? ' alerte' : '')}>${chiffre}${fleche ? html`<span className="fleche">${fleche}</span>` : null}</div>
    <div className="libelle">${libelle}</div>
    <div className="contexte">${contexte}</div>
  </div>`;
}

function constats(D) {
  const cu = D.cu, moy = D.moy;
  const romans = cu.reduce((a, b) => (b.part_prets > a.part_prets ? b : a));       // la catégorie qui pèse le plus dans les prêts
  const rotation = cu.reduce((a, b) => (b.prets_par_livre > a.prets_par_livre ? b : a));
  const etr = D.familles.find(f => f.famille_ar === 'كتب بلغات أجنبية') || D.familles[D.familles.length - 1];
  const mN = D.cc['prets_mois_' + D.anN], mN1 = D.cc['prets_mois_' + D.anN1];
  return { romans, rotation, etr, mN, mN1, moy };
}

function PageSynthese({ D, S, ui }) {
  const cc = D.cc, k = constats(D);
  const hausse = k.mN > k.mN1;
  const fiches = cc.fiches_a_verifier, part = fiches / cc.exemplaires;
  const varMois = k.mN / k.mN1 - 1;
  const ecarts = [
    ['حسب الأشهر والأيام', cc.prets_total_mois],
    ['حسب الأقسام', cc.prets_total_categories],
    ['حسب مدة الإعارة', d3.sum(D.durees, r => r.prets)],
  ];
  return html`<div>
    <h1 className="titre-page">${hausse
      ? `الإعارات ترتفع من جديد في ${iso(D.anN)} بعد سنة ${iso(D.anN1)} أهدأ`
      : `الإعارات في ${iso(D.anN)} أقل من ${iso(D.anN1)}`}</h1>
    <p className="chapeau">مكتبة جمعوية في نواكشوط: ${fN(cc.exemplaires)} نسخة و${fN(cc.prets_total_mois)} إعارة منذ يناير ${iso(D.annees[0])}. البيانات حتى ${fDate(D.date)}.</p>

    <div className="tuiles" role="list">
      <${Tuile} principale chiffre=${fN(cc.exemplaires)} libelle="نسخة في الرفوف" contexte=${`موزعة على ${fN(cc.categories)} قسما و6 عائلات`} />
      <${Tuile} chiffre=${fN(cc.titres)} libelle="عنوانا مختلفا" contexte=${`أي ${fD2(cc.exemplaires / cc.titres)} نسخة لكل عنوان في المتوسط`} />
      <${Tuile} chiffre=${fN(cc.auteurs)} libelle="مؤلفا" contexte=${`بعد توحيد طرق كتابة الاسم الواحد؛ ${fP(cc.part_arabe)} من الكتب بالعربية`} />
      <${Tuile} chiffre=${fN(cc.prets_total_mois)} libelle=${`إعارة منذ يناير ${iso(D.annees[0])}`} contexte=${`حتى ${fDate(D.date)}، أي ${fD2(cc.prets_par_livre)} إعارة لكل كتاب`} />
      <${Tuile} chiffre=${fD1(k.mN)} fleche=${(hausse ? '▲ ' : '▼ ') + fVar(varMois)} libelle=${`إعارة شهريا في ${iso(D.anN)}`}
        contexte=${`مقابل ${fD1(k.mN1)} في ${iso(D.anN1)}${D.anneeIncomplete === D.anN ? ` (سنة ${iso(D.anN)} غير مكتملة: نقارن المتوسط الشهري لا المجموع)` : ''}`} />
      <${Tuile} alerte chiffre=${fN(fiches)} libelle="بطاقة تحتاج مراجعة" contexte=${`أي ${fP(part)} من الفهرس، يصححها المتطوعون`} />
    </div>

    <div className="grille" style=${{ marginTop: '16px' }}>
      <${Vue} cls="l7" titre="ما يجب تذكره">
        <ol className="conclusions">
          <li><b>${k.romans.categorie_ar}</b> ${fP(k.romans.part_fonds)} من الرصيد لكنها <b>${fP(k.romans.part_prets)} من الإعارات</b>: هي محرك المكتبة.</li>
          <li><b>${k.rotation.categorie_ar}</b> أكثر الأقسام إعارة لكل كتاب (${fD2(k.rotation.prets_par_livre)} مقابل متوسط ${fD2(k.moy)}) برصيد صغير (${fN(k.rotation.livres)} كتابا): <b>أولوية الشراء</b>.</li>
          <li><b>${k.etr.famille_ar}</b>: ${fP(k.etr.part_fonds)} من الرصيد و${fP(k.etr.part_prets)} فقط من الإعارات: تُراجع قبل قبول تبرعات جديدة.</li>
        </ol>
      <//>
      <${Vue} cls="l5" titre=${`الإعارات الشهرية: ذروة في ${fMois(D.pm.reduce((a, b) => (b.prets > a.prets ? b : a)).mois)}، ثم تراجع، ثم انتعاش`}
        sous="عدد الإعارات كل شهر، من اليمين (أول شهر) إلى اليسار (آخر شهر)">
        <${Graphe} label="منحنى الإعارات الشهرية" rendu=${w => html`<${Sparkline} D=${D} w=${w} />`} />
        <p className="note"><a href="#temps">التفاصيل في صفحة «الإعارات عبر الزمن» ←</a></p>
      <//>

      <${Vue} cls="l7" titre="المصدر والحدود">
        <dl className="meta">
          <dt>المصدر</dt><dd>مكتبة اقرأ معي، نواكشوط: الفهرس (books.csv) وسجل الإعارات المجمّع</dd>
          <dt>تاريخ البيانات</dt><dd>${fDate(D.date)}</dd>
          <dt>الترخيص</dt><dd><span className="num">CC BY 4.0</span> (يُرجى ذكر المصدر عند إعادة الاستخدام)</dd>
        </dl>
        <ul className="limites">
          <li>لا توجد أي بيانات عن المستعيرين (لا عدد القراء ولا أعمارهم).</li>
          <li>الإعارات معروفة <b>حسب القسم</b> فقط، لا حسب العنوان: لا نعرف أي كتاب أُعير.</li>
          <li>سنة ${iso(D.anN)} غير مكتملة (حتى ${fDate(D.date)}) وشهر ${fMois(D.pm[D.pm.length - 1].mois)} جزئي: لا «تراجع» فيه، نقارن المتوسطات الشهرية.</li>
          <li>الفهرس يُدخل يدويا: ${fN(fiches)} بطاقة تحتاج مراجعة (صفحة «الجودة»).</li>
        </ul>
      <//>
      <${Vue} cls="l5" titre="لماذا لا تتطابق مجاميع الإعارات؟">
        <table className="t" style=${{ marginBottom: '8px' }}>
          <thead><tr><th>طريقة العدّ</th><th>الإعارات</th></tr></thead>
          <tbody>${ecarts.map(([l, v]) => html`<tr key=${l}><td>${l}</td><td><b>${fN(v)}</b></td></tr>`)}</tbody>
        </table>
        <p className="sous" style=${{ margin: 0 }}>
          ${fN(ecarts[0][1] - ecarts[1][1])} إعارة لا تظهر في الأقسام: على الأرجح إعارات لكتب لم يمكن ربطها بقسم (كتاب حُذف من الفهرس أو رقم تصنيف غير مقروء).
          ${' '}${fN(ecarts[0][1] - ecarts[2][1])} إعارة بلا مدة: على الأرجح كتب لم تُرجع بعد أو لم يُسجّل تاريخ إرجاعها. هذه تفسيرات مرجّحة لا مؤكدة.
        </p>
      <//>
    </div>
  </div>`;
}

// =====================================================================================  PAGE 2 · الرصيد
function PageFonds({ D, S, ui }) {
  const cu = useMemo(() => [...D.cu].sort((a, b) => b.livres - a.livres), [D]);
  const total = d3.sum(cu, r => r.livres);
  const top = cu[0];
  const fam = D.familles, ar = D.langues[0];
  const aut = D.auteurs.slice(0, 15);
  const att = r => (S.categorie && r.categorie_ar !== S.categorie) || (S.famille && r.famille_ar !== S.famille);
  return html`<div>
    <h1 className="titre-page">${`${top.categorie_ar} وحدها ${fP(top.livres / total)} من الرصيد، و${fP(ar.part)} من الكتب ${ar.langue_ar === 'العربية' ? 'بالعربية' : ar.langue_ar}`}</h1>
    <p className="chapeau">مِمّ يتكون رصيد المكتبة؟ انقر على قسم أو عائلة لتحديده في كل الصفحات.</p>
    <div className="grille">
      <${Vue} cls="l7" titre=${`${top.categorie_ar} أكبر الأقسام بفارق كبير: ${fN(top.livres)} كتابا من ${fN(total)}`}
        sous=${`عدد الكتب في كل قسم من الأقسام الـ${fN(cu.length)}، واللون حسب العائلة`}
        legende=${html`<${LegendeFamilles} S=${S} ui=${ui} />`}>
        <${Graphe} label="عدد الكتب حسب القسم" rendu=${w => html`<${BarresH} w=${w} ui=${ui} rows=${cu}
          etiquette=${r => r.categorie_ar} valeur=${r => r.livres} couleur=${r => coulFam(r.famille_ar)}
          texteValeur=${r => fN(r.livres)} attenue=${att} surClic=${r => ui.choisirCategorie(r.categorie_ar)}
          infobulle=${r => [r.categorie_ar, [`${fN(r.livres)} كتابا · ${fP(r.part_fonds)} من الرصيد`, `العائلة: ${r.famille_ar}`, `${fN(r.titres)} عنوانا · ${fN(r.auteurs)} مؤلفا`, `${fP(r.part_arabe)} بالعربية`]]}
          sousEtq=${w > 520 ? (r => r.famille_ar) : null} propEtq=${w > 520 ? 0.42 : 0.4} maxEtq=${w > 520 ? 270 : 170} />`} />
      <//>
      <div className="l5" style=${{ display: 'grid', gap: '16px', alignContent: 'start' }}>
        <${Vue} titre=${`${fam[0].famille_ar} ${fP(fam[0].part_fonds)} من الرصيد، تليه ${fam[1].famille_ar} (${fP(fam[1].part_fonds)})`}
          sous="الرصيد حسب العائلات الست">
          <${Graphe} label="الرصيد حسب العائلة" rendu=${w => html`<${BarresH} w=${w} ui=${ui} rows=${fam}
            etiquette=${r => r.famille_ar} valeur=${r => r.livres} couleur=${r => coulFam(r.famille_ar)}
            texteValeur=${r => `${fN(r.livres)} · ${fP(r.part_fonds)}`} attenue=${r => S.famille && r.famille_ar !== S.famille}
            surClic=${r => ui.choisirFamille(r.famille_ar)} propEtq=${0.45} maxEtq=${170} hauteur=${28}
            infobulle=${r => [r.famille_ar, [`${fN(r.livres)} كتابا (${fP(r.part_fonds)})`, `${fN(r.prets)} إعارة (${fP(r.part_prets)})`]]} />`} />
        <//>
        <${Vue} titre=${`${fP(ar.part)} من الكتب بالعربية، والفرنسية ثانية بـ${fP(D.langues[1].part)}`}
          sous="لغة الكتاب (مستنتجة من العنوان ورقم التصنيف)">
          <${Graphe} label="الرصيد حسب اللغة" rendu=${w => html`<${BarresH} w=${w} ui=${ui} rows=${D.langues}
            etiquette=${r => r.langue_ar} valeur=${r => r.livres} couleur=${(r, i) => (i === 0 ? C.petrole : C.clair)}
            texteValeur=${r => `${fN(r.livres)} · ${fP(r.part)}`} propEtq=${0.42} maxEtq=${170} hauteur=${28}
            attenue=${r => S.langue && r.langue !== S.langue} surClic=${r => ui.set(s => ({ langue: s.langue === r.langue ? null : r.langue }))} />`} />
        <//>
      </div>
      <${Vue} titre=${`${aut[0].auteur_reference} أكثر المؤلفين حضورا: ${pluriel(aut[0].titres, 'عنوان', 'عنوانا')}`}
        sous="المؤلفون الخمسة عشر الأكثر حضورا، بعدد العناوين المختلفة (النسخ بين قوسين)"
        note=${html`<b>طرق الكتابة المختلفة جُمعت:</b> مثلا «${D.auteurs.find(a => a.auteur_reference === 'أجاثا كريستي')?.ecritures?.split(' | ').slice(0, 4).join('، ') || '…'}» = مؤلف واحد. مرّر الفأرة على المؤلف لرؤية كل الصيغ.`}>
        <${Graphe} label="المؤلفون الأكثر حضورا" rendu=${w => html`<${BarresH} w=${w} ui=${ui} rows=${aut}
          etiquette=${r => r.auteur_reference} valeur=${r => r.titres} texteValeur=${r => `${fN(r.titres)} (${fN(r.exemplaires)})`}
          couleur=${r => coulFam(D.famDeCat[r.categorie_principale])} sousEtq=${w > 600 ? (r => r.categorie_principale) : null}
          attenue=${r => (S.categorie && r.categorie_principale !== S.categorie) || (S.famille && D.famDeCat[r.categorie_principale] !== S.famille)}
          infobulle=${r => [r.auteur_reference, [`${fN(r.titres)} عنوانا · ${fN(r.exemplaires)} نسخة`, `القسم الغالب: ${r.categorie_principale}`, `الصيغ: ${r.ecritures.split(' | ').join('، ')}`]]}
          propEtq=${0.45} maxEtq=${300} hauteur=${24} />`} />
      <//>
    </div>
  </div>`;
}

// =====================================================================================  PAGE 3 · الاستخدام
function Halteres({ rows, w, S, ui, att }) {
  const labW = Math.min(170, Math.max(100, w * 0.32)), valW = 86, haut = 30, hRow = 22;
  const H = haut + rows.length * hRow + 4;
  const xr = w - labW - 10;
  const x = d3.scaleLinear().domain([0, d3.max(rows, r => Math.max(r.part_fonds, r.part_prets))]).range([xr, valW]);
  return html`<svg width=${w} height=${H}>
    ${x.ticks(5).map(t => html`<g key=${t} className="axe"><line x1=${x(t)} x2=${x(t)} y1=${haut - 6} y2=${H} /><text x=${x(t)} y=${haut - 10} textAnchor=${A_MILIEU}>${fP(t)}</text></g>`)}
    ${rows.map((r, i) => {
      const y = haut + i * hRow + hRow / 2;
      return html`<g key=${r.categorie_ar} className="cliquable" opacity=${att(r) ? 0.25 : 1} onClick=${() => ui.choisirCategorie(r.categorie_ar)}
          onMouseMove=${e => ui.tip(e, r.categorie_ar, [`حصة الرصيد: ${fP(r.part_fonds)} (${fN(r.livres)} كتابا)`, `حصة الإعارات: ${fP(r.part_prets)} (${fN(r.prets)} إعارة)`, `الفرق: ${fPts(r.ecart_points)} نقطة`])} onMouseLeave=${ui.tipOff}>
        <rect x=${0} y=${y - hRow / 2} width=${w} height=${hRow} fill="transparent" />
        <text className="etq" x=${w} y=${y} dy="0.35em" textAnchor=${A_DROITE}>${couper(r.categorie_ar, Math.floor(labW / 7))}</text>
        <line x1=${x(r.part_fonds)} x2=${x(r.part_prets)} y1=${y} y2=${y} stroke="#94a3b8" strokeWidth="2" />
        <circle cx=${x(r.part_fonds)} cy=${y} r="5.5" fill=${C.clair} stroke=${C.moyen} strokeWidth="1.5" />
        <circle cx=${x(r.part_prets)} cy=${y} r="5.5" fill=${C.petrole} />
        <text className="val" x=${6} y=${y} dy="0.35em" textAnchor=${A_GAUCHE} fill=${r.ecart_points > 0 ? C.petrole : C.texte2}>${fPts(r.ecart_points)}</text>
      </g>`;
    })}
    <text className="lib" x=${6} y=${haut - 10} textAnchor=${A_GAUCHE}>الفرق (نقاط)</text>
  </svg>`;
}

function placerEtiquettes(points, larg, haut) {
  // Placement glouton : pour chaque point, on essaie 8 directions à 3 distances ; on garde la première position libre.
  const boites = points.map(p => ({ x1: p.x - 7, x2: p.x + 7, y1: p.y - 7, y2: p.y + 7 }));
  const chevauche = (b, liste) => liste.some(o => b.x1 < o.x2 && b.x2 > o.x1 && b.y1 < o.y2 && b.y2 > o.y1);
  const places = [];
  const ordre = [...points].sort((a, b) => b.prio - a.prio);
  const res = new Map();
  for (const p of ordre) {
    const lw = largeurTexte(p.texte, 12), lh = 14;
    let choix = null, repli = null;
    for (const d of [8, 18, 30, 44]) {
      for (const [dx, dy, ancre] of [[-1, 0, 'g'], [1, 0, 'd'], [0, -1, 'c'], [0, 1, 'c'], [-1, -1, 'g'], [1, -1, 'd'], [-1, 1, 'g'], [1, 1, 'd']]) {
        const cx = p.x + dx * d, cy = p.y + dy * d;
        const x1 = ancre === 'g' ? cx - lw : ancre === 'd' ? cx : cx - lw / 2;
        const b = { x1, x2: x1 + lw, y1: cy - lh / 2, y2: cy + lh / 2 };
        if (b.x1 < 0 || b.x2 > larg || b.y1 < 0 || b.y2 > haut) continue;
        if (!repli) repli = { b, d };
        if (!chevauche(b, places) && !chevauche(b, boites.filter((_, j) => points[j] !== p))) { choix = { b, d }; break; }
      }
      if (choix) break;
    }
    const c = choix || repli || { b: { x1: p.x + 8, x2: p.x + 8 + lw, y1: p.y - 7, y2: p.y + 7 }, d: 9 };
    places.push(c.b);
    res.set(p.id, { x: c.b.x2 - 1, y: (c.b.y1 + c.b.y2) / 2, lien: c.d > 9 });
  }
  return res;
}

function Matrice({ D, S, ui, w, att }) {
  const cu = D.cu, moy = D.moy;
  const H = Math.round(Math.min(660, Math.max(440, w * 0.75)));
  const m = { h: 16, d: 52, b: 44, g: 12 };
  const ext = d3.extent(cu, r => r.livres);
  const x = d3.scaleLog().domain([ext[0] * 0.8, ext[1] * 1.3]).range([w - m.d, m.g]);   // de droite à gauche
  const y = d3.scaleLinear().domain([0, Math.max(1.6, d3.max(cu, r => r.prets_par_livre) * 1.08)]).range([H - m.b - 16, m.h + 8]);
  const x100 = x(100), ym = y(moy);
  const nomQ = Object.fromEntries(cu.map(r => [r.quadrant, r.quadrant_ar]));
  const pts = cu.map(r => ({ id: r.categorie_ar, x: x(r.livres), y: y(r.prets_par_livre), texte: r.categorie_ar, prio: r.prets }));
  const etq = placerEtiquettes(pts, w - m.d, H - m.b - 2);
  const quads = [
    { q: 'à renforcer', x1: x100, x2: w - m.d, y1: m.h, y2: ym, tx: w - m.d - 6, ty: m.h + 14, a: A_DROITE },
    { q: 'pilier', x1: m.g, x2: x100, y1: m.h, y2: ym, tx: m.g + 6, ty: m.h + 14, a: A_GAUCHE },
    { q: 'niche', x1: x100, x2: w - m.d, y1: ym, y2: H - m.b, tx: w - m.d - 6, ty: ym + 18, a: A_DROITE },
    { q: 'à réévaluer', x1: m.g, x2: x100, y1: ym, y2: H - m.b, tx: m.g + 6, ty: ym + 18, a: A_GAUCHE },
  ];
  const ticksX = [10, 20, 50, 100, 200, 500, 1000].filter(t => t >= x.domain()[0] && t <= x.domain()[1]);
  return html`<svg width=${w} height=${H}>
    ${quads.map((q, i) => html`<g key=${q.q}>
      <rect x=${q.x1} y=${q.y1} width=${Math.max(0, q.x2 - q.x1)} height=${Math.max(0, q.y2 - q.y1)} fill=${i === 0 || i === 3 ? '#f1f5f9' : '#f8fafc'} />
      <text x=${q.tx} y=${q.ty} textAnchor=${q.a} fontSize="13.5" fontWeight="700" fill=${C.texte2}>${nomQ[q.q] || q.q}</text>
    </g>`)}
    ${ticksX.map(t => html`<g key=${t} className="axe"><line x1=${x(t)} x2=${x(t)} y1=${H - m.b} y2=${H - m.b + 5} /><text x=${x(t)} y=${H - m.b + 18} textAnchor=${A_MILIEU}>${fN(t)}</text></g>`)}
    ${y.ticks(4).map(t => html`<g key=${t} className="axe"><text x=${w - m.d + 8} y=${y(t)} dy="0.35em" textAnchor=${A_GAUCHE}>${fD1(t)}</text></g>`)}
    <line x1=${m.g} x2=${w - m.d} y1=${H - m.b} y2=${H - m.b} stroke=${C.bord} />
    <text className="lib" x=${(w - m.d + m.g) / 2} y=${H - 6} textAnchor=${A_MILIEU}>عدد الكتب في الرفوف (سلم لوغاريتمي، يزيد نحو اليسار)</text>
    <text className="lib" transform=${`translate(${w - 6},${(H - m.b) / 2}) rotate(90)`} textAnchor=${A_MILIEU}>إعارات لكل كتاب</text>
    <line x1=${x100} x2=${x100} y1=${m.h} y2=${H - m.b} stroke=${C.texte} strokeDasharray="4 3" />
    <line x1=${m.g} x2=${w - m.d} y1=${ym} y2=${ym} stroke=${C.texte} strokeDasharray="4 3" />
    <text className="annot" x=${x100 - 4} y=${m.h + 14} textAnchor=${A_DROITE}>${fN(100)} كتاب</text>
    <text className="annot" x=${(x100 + m.g) / 2} y=${ym - 6} textAnchor=${A_MILIEU}>المتوسط ${fD2(moy)}</text>
    ${cu.map(r => {
      const p = pts.find(q => q.id === r.categorie_ar), e = etq.get(r.categorie_ar), a = att(r);
      return html`<g key=${r.categorie_ar} className="cliquable" opacity=${a ? 0.22 : 1} onClick=${() => ui.choisirCategorie(r.categorie_ar)}
          onMouseMove=${ev => ui.tip(ev, r.categorie_ar, [`${fN(r.livres)} كتابا · ${fN(r.prets)} إعارة`, `${fD2(r.prets_par_livre)} إعارة لكل كتاب`, `الخانة: ${r.quadrant_ar}`, `العائلة: ${r.famille_ar}`])} onMouseLeave=${ui.tipOff}>
        ${e.lien ? html`<line x1=${p.x} y1=${p.y} x2=${e.x - largeurTexte(r.categorie_ar, 12) / 2} y2=${e.y} stroke="#94a3b8" strokeWidth="0.8" />` : null}
        <circle cx=${p.x} cy=${p.y} r=${S.categorie === r.categorie_ar ? 8 : 6} fill=${coulFam(r.famille_ar)} stroke="#fff" strokeWidth="1.5" />
        <text x=${e.x} y=${e.y} dy="0.35em" textAnchor=${A_DROITE} fontSize="12" fill=${C.texte} paintOrder="stroke" stroke="#fff" strokeWidth="3" strokeLinejoin="round">${r.categorie_ar}</text>
      </g>`;
    })}
  </svg>`;
}

function PetitsMultiples({ D, rows, w, S, ui }) {
  const n = rows.length, cols = w >= 760 ? 4 : 2;
  const pw = w / cols, ph = 128, m = { h: 30, b: 22, c: 26 };
  const an = D.annees;
  return html`<svg width=${w} height=${Math.ceil(n / cols) * ph}>
    ${rows.map((r, i) => {
      const ox = w - (i % cols + 1) * pw, oy = Math.floor(i / cols) * ph;   // de droite à gauche
      const vals = an.map(a => ({ a, v: r['prets_mois_' + a] })).filter(d => !isNaN(d.v));
      const x = d3.scalePoint().domain(an).range([pw - m.c, m.c]);
      const y = d3.scaleLinear().domain([0, d3.max(vals, d => d.v) * 1.25]).range([ph - m.b, m.h + 6]);
      const dN = vals.find(d => d.a === D.anN), dN1 = vals.find(d => d.a === D.anN1);
      const varr = dN && dN1 && dN1.v > 0 ? dN.v / dN1.v - 1 : NaN;
      const a = S.categorie && r.categorie_ar !== S.categorie;
      return html`<g key=${r.categorie_ar} transform=${`translate(${ox},${oy})`} opacity=${a ? 0.3 : 1} className="cliquable" onClick=${() => ui.choisirCategorie(r.categorie_ar)}>
        <rect x="4" y="2" width=${pw - 8} height=${ph - 6} rx="6" fill=${C.fond} />
        <text x=${pw - 12} y="20" textAnchor=${A_DROITE} fontSize="13.5" fontWeight="700" fill=${C.texte}>${couper(r.categorie_ar, Math.floor(pw / 9))}</text>
        <text x="12" y="20" textAnchor=${A_GAUCHE} fontSize="12.5" fontWeight="700" fill=${varr >= 0 ? C.petrole : C.texte2}>${isNaN(varr) ? '' : fVar(varr)}</text>
        <path d=${d3.line().x(d => x(d.a)).y(d => y(d.v))(vals)} fill="none" stroke=${C.petrole} strokeWidth="2" />
        ${vals.map(d => html`<g key=${d.a}>
          <circle cx=${x(d.a)} cy=${y(d.v)} r="3.5" fill=${d.a === D.anneeIncomplete ? '#fff' : C.petrole} stroke=${C.petrole} strokeWidth="1.5" />
          <text x=${x(d.a)} y=${y(d.v) - 8} textAnchor=${A_MILIEU} fontSize="12" fill=${C.texte}>${fD1(d.v)}</text>
          <text x=${x(d.a)} y=${ph - 8} textAnchor=${A_MILIEU} fontSize="11.5" fill=${C.texte2}>${iso(d.a)}${d.a === D.anneeIncomplete ? '*' : ''}</text>
        </g>`)}
      </g>`;
    })}
  </svg>`;
}

function recommandations(D) {
  const moy = D.moy;
  const renf = D.cu.filter(r => r.prets_par_livre > moy && r.ecart_points > 0).sort((a, b) => b.prets_par_livre - a.prets_par_livre).slice(0, 3);
  const reev = D.cu.filter(r => r.quadrant === 'à réévaluer').sort((a, b) => a.prets_par_livre - b.prets_par_livre).slice(0, 3);
  const zero = D.cu.filter(r => r.prets === 0);
  return { renf, reev, zero };
}

function PageUsage({ D, S, ui }) {
  const cu = D.cu, moy = D.moy;
  const att = r => (S.categorie && r.categorie_ar !== S.categorie) || (S.famille && r.famille_ar !== S.famille);
  const parEcart = useMemo(() => [...cu].sort((a, b) => b.ecart_points - a.ecart_points), [cu]);
  const parPpl = useMemo(() => [...cu].sort((a, b) => b.prets_par_livre - a.prets_par_livre), [cu]);
  const top8 = useMemo(() => [...cu].sort((a, b) => b.prets - a.prets).slice(0, 8), [cu]);
  const evo = top8.map(r => ({ r, v: r['prets_mois_' + D.anN] / r['prets_mois_' + D.anN1] - 1 })).filter(d => isFinite(d.v));
  const plusH = evo.reduce((a, b) => (b.v > a.v ? b : a)), plusB = evo.reduce((a, b) => (b.v < a.v ? b : a));
  const { renf, reev, zero } = recommandations(D);
  const nQ = q => cu.filter(r => r.quadrant === q).length;
  const best = parPpl[0], e0 = parEcart[0];
  const totCat = D.cc.prets_total_categories, totMois = D.cc.prets_total_mois;
  return html`<div>
    <h1 className="titre-page">${`الأولوية للشراء: ${renf[0] ? renf[0].categorie_ar : '—'}، وأقسام كبيرة نادرا ما تُعار تحتاج مراجعة`}</h1>
    <p className="chapeau">أين نشتري، وأي التبرعات نطلب؟ نقارن مكان كل قسم في الرفوف بنصيبه من الإعارات. انقر على قسم لتحديده في كل الصفحات.</p>

    <div className="grille">
      <section className="carte l12 encadre" aria-label="توصيات">
        <div className="recos">
          <div>
            <h3>أقسام تستحق التعزيز (شراء وطلب تبرعات)</h3>
            <ol>${renf.map(r => html`<li key=${r.categorie_ar}><b>${r.categorie_ar}</b>: ${fD2(r.prets_par_livre)} إعارة لكل كتاب مقابل ${fD2(moy)} في المتوسط
              <small>${fP(r.part_prets)} من الإعارات مقابل ${fP(r.part_fonds)} من الرصيد (${fN(r.livres)} كتابا)؛ المتوسط الشهري ${fD1(r['prets_mois_' + D.anN])} في ${iso(D.anN)} مقابل ${fD1(r['prets_mois_' + D.anN1])} في ${iso(D.anN1)}</small></li>`)}</ol>
          </div>
          <div>
            <h3>أقسام تحتاج مراجعة قبل قبول تبرعات جديدة</h3>
            <ol>${reev.map(r => html`<li key=${r.categorie_ar}><b>${r.categorie_ar}</b>: ${fN(r.livres)} كتابا و${fN(r.prets)} إعارة فقط
              <small>${fD2(r.prets_par_livre)} إعارة لكل كتاب: نراجع العرض والترتيب والتعريف بالقسم قبل أي إضافة</small></li>`)}</ol>
            ${zero.length ? html`<p className="sous" style=${{ margin: '6px 0 0' }}>بلا أي إعارة منذ ${iso(D.annees[0])}: ${zero.map(r => `${r.categorie_ar} (${fN(r.livres)} كتابا)`).join('، ')}.</p>` : null}
          </div>
        </div>
      </section>

      <${Vue} cls="l6" titre=${`${e0.categorie_ar} تأخذ من الإعارات ${fPts(e0.ecart_points)} نقطة أكثر من حصتها في الرفوف`}
        sous="حصة كل قسم من الرصيد ومن الإعارات، مرتبة حسب الفرق"
        legende=${html`<div className="legende"><span><i style=${{ background: C.clair, border: '1.5px solid ' + C.moyen, borderRadius: '50%' }}></i>حصة الرصيد</span><span><i style=${{ background: C.petrole, borderRadius: '50%' }}></i>حصة الإعارات</span></div>`}
        note=${html`الحصص محسوبة على ${fN(totCat)} إعارة مسجلة حسب القسم (مقابل ${fN(totMois)} حسب الأشهر: ${fN(totMois - totCat)} إعارة لم تُربط بقسم، انظر صفحة الملخص).`}>
        <${Graphe} label="حصة الرصيد مقابل حصة الإعارات" rendu=${w => html`<${Halteres} rows=${parEcart} w=${w} S=${S} ui=${ui} att=${att} />`} />
      <//>
      <${Vue} cls="l6" titre=${`${best.categorie_ar} الأكثر إعارة لكل كتاب: ${fD2(best.prets_par_livre)} مقابل ${fD2(moy)} في المتوسط`}
        sous="عدد الإعارات منذ يناير 2024 مقسوما على عدد الكتب في القسم؛ بالأزرق الداكن الأقسام فوق المتوسط">
        <${Graphe} label="الإعارات لكل كتاب حسب القسم" rendu=${w => html`<${BarresH} w=${w} ui=${ui} rows=${parPpl}
          etiquette=${r => r.categorie_ar} valeur=${r => r.prets_par_livre} texteValeur=${r => fD2(r.prets_par_livre)}
          couleur=${r => (r.prets_par_livre > moy ? C.petrole : C.clair)} attenue=${att} surClic=${r => ui.choisirCategorie(r.categorie_ar)}
          refLigne=${{ valeur: moy, libelle: `متوسط المكتبة ${fD2(moy)}` }} propEtq=${0.34} maxEtq=${170}
          infobulle=${r => [r.categorie_ar, [`${fN(r.prets)} إعارة ÷ ${fN(r.livres)} كتابا = ${fD2(r.prets_par_livre)}`]]} />`} />
      <//>

      <${Vue} titre=${`مصفوفة القرار: ${compte(nQ('à renforcer'), 'قسم صغير', 'قسمان صغيران', 'أقسام صغيرة')} كثيرة الإعارة تستحق التعزيز، و${compte(nQ('à réévaluer'), 'قسم كبير', 'قسمان كبيران', 'أقسام كبيرة')} قليلة الإعارة تحتاج مراجعة`}
        sous=${`كل نقطة قسم: يمينا الأقسام الصغيرة (أقل من ${fN(100)} كتاب)، وفوق الخط الأقسام التي تُعار أكثر من المتوسط (${fD2(moy)} إعارة لكل كتاب)`}
        legende=${html`<${LegendeFamilles} S=${S} ui=${ui} />`}>
        <${Graphe} min=${560} label="مصفوفة القرار" rendu=${w => html`<${Matrice} D=${D} S=${S} ui=${ui} w=${w} att=${att} />`} />
      <//>

      <${Vue} titre=${`الأقسام الثمانية الأكثر إعارة: ${plusH.r.categorie_ar} ترتفع بقوة في ${iso(D.anN)} (${fVar(plusH.v)})، و${plusB.r.categorie_ar} ${plusB.v < 0 ? `تتراجع (${fVar(plusB.v)})` : 'أضعفها ارتفاعا'}`}
        sous=${`متوسط الإعارات الشهري لكل سنة (لا المجموع، لأن ${iso(D.anN)} غير مكتملة)؛ النسبة = تغيّر ${iso(D.anN)} مقابل ${iso(D.anN1)}. سلم مستقل لكل قسم.`}
        note=${`* ${iso(D.anN)}: متوسط على الأشهر المسجلة حتى ${fDate(D.date)}.`}>
        <${Graphe} label="تطور الإعارات الشهرية للأقسام الثمانية الأولى" rendu=${w => html`<${PetitsMultiples} D=${D} rows=${top8} w=${w} S=${S} ui=${ui} />`} />
      <//>
    </div>
  </div>`;
}

// =====================================================================================  PAGE 4 · الإعارات عبر الزمن
function SerieMensuelle({ D, w }) {
  const pm = D.pm, H = 300, m = { h: 34, b: 40, d: 40, g: 8 };
  const x = d3.scaleBand().domain(pm.map(r => r.mois)).range([w - m.d, m.g]).padding(0.18);
  const y = d3.scaleLinear().domain([0, d3.max(pm, r => r.prets) * 1.15]).nice().range([H - m.b, m.h]);
  const cx = r => x(r.mois) + x.bandwidth() / 2;
  const complets = pm.filter(r => !r.mois_incomplet);
  const rec = complets.reduce((a, b) => (b.prets > a.prets ? b : a));
  const creux = complets.reduce((a, b) => (b.prets < a.prets ? b : a));
  const iInc = pm.findIndex(r => r.mois_incomplet);
  // la moyenne mobile centrée des 2 derniers mois inclut le mois incomplet : tracée en pointillé
  const sur = iInc >= 0 ? pm.slice(0, Math.max(1, iInc - 1)) : pm;
  const sous = iInc >= 0 ? pm.slice(Math.max(0, iInc - 2)) : [];
  const ligne = d3.line().x(cx).y(r => y(r.moyenne_3_mois)).defined(r => !isNaN(r.moyenne_3_mois)).curve(d3.curveMonotoneX);
  const annot = (r, txt, dy) => html`<g>
    <line x1=${cx(r)} x2=${cx(r)} y1=${y(r.prets) - 4} y2=${y(r.prets) - dy + 4} stroke=${C.texte} />
    <text className="annot" x=${cx(r) + (cx(r) > w / 2 ? 4 : -4)} y=${y(r.prets) - dy} textAnchor=${cx(r) > w / 2 ? A_DROITE : A_GAUCHE} fontWeight="600">${txt}</text>
  </g>`;
  return html`<svg width=${w} height=${H}>
    ${y.ticks(4).map(t => html`<g key=${t} className="axe"><line x1=${m.g} x2=${w - m.d} y1=${y(t)} y2=${y(t)} /><text x=${w - m.d + 6} y=${y(t)} dy="0.35em" textAnchor=${A_GAUCHE}>${fN(t)}</text></g>`)}
    ${pm.map(r => html`<rect key=${r.mois} x=${x(r.mois)} y=${y(r.prets)} width=${x.bandwidth()} height=${H - m.b - y(r.prets)}
      fill=${r.mois_incomplet ? '#fff' : C.clair} stroke=${r.mois_incomplet ? C.alerte : 'none'} strokeWidth="1.5" strokeDasharray=${r.mois_incomplet ? '3 2' : null} />`)}
    <path d=${ligne(sur)} fill="none" stroke=${C.petrole} strokeWidth="2.5" />
    ${sous.length ? html`<path d=${ligne(sous)} fill="none" stroke=${C.petrole} strokeWidth="2" strokeDasharray="4 4" opacity="0.6" />` : null}
    ${pm.filter(r => r.mois_num === 1).map(r => html`<g key=${r.annee} className="axe">
      <line x1=${x(r.mois) + x.bandwidth() + 1} x2=${x(r.mois) + x.bandwidth() + 1} y1=${H - m.b} y2=${H - m.b + 26} />
      <text x=${x(r.mois) + x.bandwidth() - 2} y=${H - 8} textAnchor=${A_DROITE} fontWeight="600">${iso(r.annee)}</text></g>`)}
    ${pm.filter(r => r.mois_num % 3 === 1).map(r => html`<text key=${'m' + r.mois} className="lib" x=${cx(r)} y=${H - m.b + 14} textAnchor=${A_MILIEU} fontSize="11">${w > 700 ? MOIS[r.mois_num - 1] : iso(r.mois_num)}</text>`)}
    ${annot(rec, `الذروة: ${fMois(rec.mois)} (${fN(rec.prets)})`, 22)}
    ${annot(creux, `أدنى شهر مكتمل: ${fMois(creux.mois)} (${fN(creux.prets)})`, 50)}
    ${iInc >= 0 ? html`<text className="annot-alerte" x=${cx(pm[iInc])} y=${y(pm[iInc].prets) - 10} textAnchor=${A_GAUCHE}>${fMois(pm[iInc].mois)}: غير مكتمل (حتى ${iso(+D.date.slice(8, 10))})</text>` : null}
  </svg>`;
}

function LignesAnnees({ D, w }) {
  const pm = D.pm, H = 260, m = { h: 16, b: 30, d: 40, g: 120 };
  const x = d3.scalePoint().domain(d3.range(1, 13)).range([w - m.d, m.g]);
  const y = d3.scaleLinear().domain([0, d3.max(pm, r => r.prets) * 1.1]).nice().range([H - m.b, m.h]);
  const couleurs = [C.clair, C.moyen, C.petrole];
  const ans = D.annees.slice(-3);
  const ligne = d3.line().x(r => x(r.mois_num)).y(r => y(r.prets));
  return html`<svg width=${w} height=${H}>
    ${y.ticks(4).map(t => html`<g key=${t} className="axe"><line x1=${m.g} x2=${w - m.d} y1=${y(t)} y2=${y(t)} /><text x=${w - m.d + 6} y=${y(t)} dy="0.35em" textAnchor=${A_GAUCHE}>${fN(t)}</text></g>`)}
    ${d3.range(1, 13).map(i => html`<text key=${i} className="lib" x=${x(i)} y=${H - 8} textAnchor=${A_MILIEU} fontSize="11.5">${w > 640 ? MOIS[i - 1] : iso(i)}</text>`)}
    ${ans.map((a, k) => {
      const rows = pm.filter(r => r.annee === a), comp = rows.filter(r => !r.mois_incomplet), inc = rows.find(r => r.mois_incomplet);
      const col = couleurs[k + (3 - ans.length)], der = comp[comp.length - 1];
      return html`<g key=${a}>
        <path d=${ligne(comp)} fill="none" stroke=${col} strokeWidth=${a === D.anN ? 3 : 2.2} />
        ${comp.map(r => html`<circle key=${r.mois} cx=${x(r.mois_num)} cy=${y(r.prets)} r="2.5" fill=${col} />`)}
        ${inc ? html`<path d=${ligne([der, inc])} fill="none" stroke=${C.alerte} strokeWidth="2" strokeDasharray="3 3" />
          <circle cx=${x(inc.mois_num)} cy=${y(inc.prets)} r="4" fill="#fff" stroke=${C.alerte} strokeWidth="2" />` : null}
        <text x=${x((inc || der).mois_num) - 8} y=${y((inc || der).prets)} dy="0.35em" textAnchor=${A_DROITE} fontSize="13" fontWeight="700"
          fill=${a === D.anN ? C.petrole : C.texte2}>${iso(a)}${inc ? ' (حتى ' + iso(+D.date.slice(8, 10)) + ' ' + MOIS[inc.mois_num - 1] + ')' : ''}</text>
      </g>`;
    })}
  </svg>`;
}

function Calendrier({ D, w }) {
  // colonnes = semaines (de droite à gauche), lignes = jours du samedi au vendredi ; un bloc par année
  const pj = D.pj, max = d3.max(pj, r => r.prets), col = sequentiel(max);
  const ordreJour = d => (new Date(d + 'T00:00:00Z').getUTCDay() + 1) % 7;   // samedi = 0 … vendredi = 6
  const jours = D.pjs.map(r => r.jour_ar);
  const labW = 52, gap = 2;
  const cell = Math.max(9, Math.min(16, Math.floor((w - labW) / 54)));
  const blocH = 7 * cell + 52;
  const ans = [...new Set(pj.map(r => r.date.slice(0, 4)))];
  const larg = labW + 54 * cell;
  return html`<svg width=${Math.max(w, larg)} height=${ans.length * blocH}>
    ${ans.map((a, k) => {
      const rows = pj.filter(r => r.date.startsWith(a));
      const decal = ordreJour(a + '-01-01');
      const oy = k * blocH + 42;
      const W = Math.max(w, larg);
      const pos = r => {
        const j = Math.round((Date.parse(r.date + 'T00:00:00Z') - Date.parse(a + '-01-01T00:00:00Z')) / 864e5);
        const c = Math.floor((j + decal) / 7);
        return { x: W - labW - (c + 1) * cell, y: oy + ordreJour(r.date) * cell };
      };
      const debutsMois = rows.filter(r => r.date.endsWith('-01'));
      return html`<g key=${a}>
        <text x=${W} y=${oy - 24} textAnchor=${A_DROITE} fontSize="14" fontWeight="700" fill=${C.texte}>${iso(a)}${a === D.anneeIncomplete ? ' (حتى ' + fDate(D.date) + ')' : ''}</text>
        ${debutsMois.map(r => html`<text key=${r.date} className="lib" x=${pos(r).x + cell} y=${oy - 5} textAnchor=${A_DROITE} fontSize="11">${MOIS[+r.date.slice(5, 7) - 1]}</text>`)}
        ${jours.map((j, i) => (i % 2 === 0 ? html`<text key=${j} className="lib" x=${W} y=${oy + i * cell + cell / 2} dy="0.35em" textAnchor=${A_DROITE} fontSize="11">${j}</text>` : null))}
        ${rows.map(r => {
          const p = pos(r);
          return html`<rect key=${r.date} x=${p.x} y=${p.y} width=${cell - gap} height=${cell - gap} rx="2"
            fill=${r.prets === 0 ? '#fff' : col(r.prets)} stroke=${r.prets === 0 ? '#cbd5e1' : 'none'} strokeWidth="1">
            <title>${fDate(r.date)} (${r.jour_ar}): ${r.prets === 0 ? 'لا إعارة' : r.prets + ' إعارة'}</title></rect>`;
        })}
      </g>`;
    })}
  </svg>`;
}

function Histogramme({ D, w, med, p30 }) {
  const d = D.durees, H = 260, m = { h: 40, b: 34, d: 34, g: 8 };
  const maxJ = d3.max(d, r => r.jours);
  const x = d3.scaleBand().domain(d.map(r => r.jours)).range([w - m.d, m.g]).paddingInner(0.12);
  const y = d3.scaleLinear().domain([0, d3.max(d, r => r.prets) * 1.12]).nice().range([H - m.b, m.h]);
  const pics = [...d].filter(r => r.jours < maxJ).sort((a, b) => b.prets - a.prets).slice(0, 2).map(r => r.jours);
  const cx = j => x(j) + x.bandwidth() / 2;
  const x30 = x(30);
  return html`<svg width=${w} height=${H}>
    <defs><pattern id="hachures" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <rect width="5" height="5" fill=${C.clair} /><line x1="0" y1="0" x2="0" y2="5" stroke=${C.moyen} strokeWidth="2" /></pattern></defs>
    <rect x=${m.g} y=${m.h - 18} width=${Math.max(0, x30 - m.g)} height=${H - m.b - m.h + 18} fill=${C.fond} />
    <text className="annot" x=${m.g + 4} y=${m.h - 6} textAnchor=${A_GAUCHE} fontWeight="600">${fP(p30)} من الإعارات تتجاوز ${iso(30)} يوما ←</text>
    ${y.ticks(4).map(t => html`<g key=${t} className="axe"><line x1=${m.g} x2=${w - m.d} y1=${y(t)} y2=${y(t)} /><text x=${w - m.d + 6} y=${y(t)} dy="0.35em" textAnchor=${A_GAUCHE}>${fN(t)}</text></g>`)}
    ${d.map(r => html`<rect key=${r.jours} x=${x(r.jours)} y=${y(r.prets)} width=${x.bandwidth()} height=${H - m.b - y(r.prets)}
      fill=${r.jours === maxJ ? 'url(#hachures)' : pics.includes(r.jours) ? C.petrole : C.clair}>
      <title>${r.jours === maxJ ? `${maxJ} يوما أو أكثر` : `${r.jours} يوما`}: ${r.prets} إعارة</title></rect>`)}
    ${pics.map(j => html`<text key=${j} className="val" x=${cx(j)} y=${y(d.find(r => r.jours === j).prets) - 6} textAnchor=${A_MILIEU}>${iso(j)} ي</text>`)}
    <line x1=${cx(med)} x2=${cx(med)} y1=${m.h - 18} y2=${H - m.b} stroke=${C.texte} strokeDasharray="4 3" />
    <text className="annot" x=${cx(med) + 4} y=${m.h - 6} textAnchor=${A_DROITE}>الوسيط: ${fN(med)} يوما</text>
    <text className="annot" x=${cx(maxJ)} y=${y(d.find(r => r.jours === maxJ).prets) - 6} textAnchor=${A_MILIEU}>${iso(maxJ)}+ ي</text>
    ${[0, 7, 14, 21, 30, 45, 60, 75, 90].filter(t => t <= maxJ).map(t => html`<text key=${t} className="lib" x=${cx(t)} y=${H - m.b + 16} textAnchor=${A_MILIEU}>${iso(t)}</text>`)}
    <text className="lib" x=${(w) / 2} y=${H - 2} textAnchor=${A_MILIEU}>مدة الإعارة بالأيام (من اليمين إلى اليسار)</text>
  </svg>`;
}

const trancheAr = t => {
  const m = String(t).match(/^(\d+)\s*[–-]\s*(\d+)/);
  if (m) return `من ${iso(m[1])} إلى ${iso(m[2])} يوما`;
  const p = String(t).match(/^(\d+)/);
  return p ? `${iso(p[1])} يوما فأكثر` : t;
};

function PageTemps({ D, S, ui }) {
  const pm = D.pm, pj = D.pj, pjs = D.pjs;
  const complets = pm.filter(r => !r.mois_incomplet);
  const rec = complets.reduce((a, b) => (b.prets > a.prets ? b : a));
  const creux = complets.reduce((a, b) => (b.prets < a.prets ? b : a));
  const sans = pj.filter(r => r.prets === 0).length;
  const maxJ = pj.reduce((a, b) => (b.prets > a.prets ? b : a));
  const bestJ = pjs.reduce((a, b) => (b.moyenne_par_jour_avec_pret > a.moyenne_par_jour_avec_pret ? b : a));
  const minJ = pjs.reduce((a, b) => (b.moyenne_par_jour_avec_pret < a.moyenne_par_jour_avec_pret ? b : a));
  const totalD = d3.sum(D.durees, r => r.prets);
  let cum = 0; const med = (D.durees.find(r => (cum += r.prets) >= totalD / 2) || {}).jours;
  const p30 = d3.sum(D.durees.filter(r => r.jours > 30), r => r.prets) / totalD;
  // mois où l'année N dépasse N-1 (mois complets seulement)
  const mN = complets.filter(r => r.annee === D.anN), mN1 = Object.fromEntries(pm.filter(r => r.annee === D.anN1).map(r => [r.mois_num, r.prets]));
  const nPlus = mN.filter(r => r.prets > mN1[r.mois_num]).length;
  return html`<div>
    <h1 className="titre-page">${`الإعارات تنتعش في ${iso(D.anN)}: ${fD1(D.cc['prets_mois_' + D.anN])} إعارة شهريا مقابل ${fD1(D.cc['prets_mois_' + D.anN1])} في ${iso(D.anN1)}`}</h1>
    <p className="chapeau">هل ترتفع الإعارات؟ متى نُعير؟ وكم يبقى الكتاب خارج المكتبة؟ الوقت يُقرأ من اليمين إلى اليسار.</p>
    <div className="grille">
      <${Vue} titre=${`الذروة في ${fMois(rec.mois)} (${fN(rec.prets)} إعارة)، وأدنى شهر مكتمل ${fMois(creux.mois)} (${fN(creux.prets)})`}
        sous="الإعارات كل شهر (أعمدة) ومتوسطها المتحرك على ثلاثة أشهر (خط)"
        legende=${html`<div className="legende"><span><i style=${{ background: C.clair }}></i>إعارات الشهر</span><span><i style=${{ background: C.petrole, height: '3px' }}></i>المتوسط على 3 أشهر</span><span><i style=${{ background: '#fff', border: '1.5px dashed ' + C.alerte }}></i>شهر غير مكتمل</span></div>`}
        note=${`آخر شهر جزئي: لا يدل انخفاضه على تراجع. المتوسط المتحرك للشهرين الأخيرين (منقط) يشمل هذا الشهر الجزئي.`}>
        <${Graphe} min=${620} label="الإعارات الشهرية" rendu=${w => html`<${SerieMensuelle} D=${D} w=${w} />`} />
      <//>
      <${Vue} cls="l6" titre=${`${iso(D.anN)} أعلى من ${iso(D.anN1)} في ${fN(nPlus)} من ${fN(mN.length)} أشهر مكتملة`}
        sous="الإعارات الشهرية، خط لكل سنة، لمقارنة المواسم">
        <${Graphe} min=${380} label="مقارنة السنوات" rendu=${w => html`<${LignesAnnees} D=${D} w=${w} />`} />
      <//>
      <${Vue} cls="l6" titre=${`${bestJ.jour_ar} أنشط أيام الأسبوع: ${fD2(bestJ.moyenne_par_jour_avec_pret)} إعارة في المتوسط، و${minJ.jour_ar} الأهدأ (${fD2(minJ.moyenne_par_jour_avec_pret)})`}
        sous="متوسط الإعارات في الأيام التي سُجّلت فيها إعارة واحدة على الأقل، من السبت إلى الجمعة">
        <${Graphe} label="إيقاع الأسبوع" rendu=${w => html`<${BarresV} w=${w} ui=${ui} rows=${pjs} H=${250}
          etiquette=${r => r.jour_ar} valeur=${r => r.moyenne_par_jour_avec_pret} texteValeur=${r => fD2(r.moyenne_par_jour_avec_pret)}
          couleur=${r => (r === bestJ ? C.petrole : C.clair)}
          infobulle=${r => [r.jour_ar, [`${fN(r.prets)} إعارة في ${fN(r.jours_avec_pret)} يوما فيه إعارة`, `${fN(r.jours - r.jours_avec_pret)} يوما بلا إعارة`]]} />`} />
      <//>
      <${Vue} titre=${`${fN(sans)} يوما بلا أي إعارة من ${fN(pj.length)}، وأكثر يوم ${fN(maxJ.prets)} إعارة (${fDate(maxJ.date)})`}
        sous="كل مربع يوم: الأعمدة أسابيع (من اليمين إلى اليسار)، والأسطر أيام الأسبوع من السبت إلى الجمعة"
        legende=${html`<div className="legende">
          <span><i style=${{ background: '#fff', border: '1px solid #cbd5e1' }}></i>بلا إعارة</span>
          ${[1, Math.round(maxJ.prets / 3), Math.round(2 * maxJ.prets / 3), maxJ.prets].map(v => html`<span key=${v}><i style=${{ background: sequentiel(maxJ.prets)(v) }}></i>${fN(v)}</span>`)}
          <span>إعارة في اليوم</span></div>`}>
        <div className="defile"><${Graphe} min=${560} label="تقويم الإعارات اليومية" rendu=${w => html`<${Calendrier} D=${D} w=${w} />`} /></div>
      <//>
      <${Vue} cls="l8" titre=${`نصف الإعارات تعود خلال ${fN(med)} يوما، و${fP(p30)} تتجاوز ${iso(30)} يوما`}
        sous=${`عدد الإعارات حسب مدتها بالأيام؛ ذروتان واضحتان عند أسبوع وأسبوعين، والعمود المخطط يجمع الإعارات الطويلة جدا`}
        note=${`المدد معروفة لـ${fN(totalD)} إعارة من ${fN(D.cc.prets_total_mois)}: الفرق على الأرجح إعارات لم تُرجع بعد أو لم يُسجّل تاريخ إرجاعها.`}>
        <${Graphe} min=${520} label="توزيع مدة الإعارة" rendu=${w => html`<${Histogramme} D=${D} w=${w} med=${med} p30=${p30} />`} />
      <//>
      <${Vue} cls="l4" titre=${`${fP(d3.sum(D.tranches.slice(0, 2), r => r.part))} من الإعارات تعود خلال أسبوعين`} sous="حصة الإعارات حسب فئة المدة">
        <${Graphe} label="فئات مدة الإعارة" rendu=${w => html`<${BarresH} w=${w} ui=${ui} rows=${D.tranches}
          etiquette=${r => trancheAr(r.tranche)} valeur=${r => r.part} texteValeur=${r => fP(r.part)}
          couleur=${(r, i) => (i === D.tranches.length - 1 ? 'url(#hachures2)' : C.clair)} propEtq=${0.5} maxEtq=${150} hauteur=${30} />`} />
        <svg width="0" height="0" style=${{ position: 'absolute' }}><defs><pattern id="hachures2" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="5" height="5" fill=${C.clair} /><line x1="0" y1="0" x2="0" y2="5" stroke=${C.moyen} strokeWidth="2" /></pattern></defs></svg>
      <//>
    </div>
  </div>`;
}

// =====================================================================================  PAGE 5 · الرفوف
function PageRayons({ D, S, ui }) {
  const [tous, setTous] = useState(false);
  const [voirCompletes, setVoirCompletes] = useState(false);
  const ex3 = useMemo(() => D.exemplaires.filter(r => r.exemplaires >= 3), [D]);
  const ex3f = ex3.filter(r => !S.categorie || r.categorie_ar === S.categorie);
  const liste = tous ? ex3f : ex3f.slice(0, 20);
  const dist = D.expDist, totT = d3.sum(dist, r => r.titres), plus3 = d3.sum(dist.slice(2), r => r.titres);
  const inc = D.series.filter(r => !r.complete);
  const seriesV = (voirCompletes ? D.series : inc).filter(r => !S.categorie || r.categorie_ar === S.categorie);
  const titreEx = r => r.titre_oeuvre + (r.volume ? ` (ج ${r.volume})` : '');
  const cotes = r => r.cotes.split(' ');
  const top = ex3[0];
  const pire = inc[0];
  return html`<div>
    <h1 className="titre-page">${`${fN(plus3)} عنوانا في 3 نسخ أو أكثر، و${fN(inc.length)} سلسلة ناقصة الأجزاء`}</h1>
    <p className="chapeau">ماذا نسحب من الرفوف، وماذا نكمل؟ النسخ الزائدة يمكن إهداؤها لمكتبات أخرى؛ الأجزاء المفقودة تُطلب تبرعا.</p>
    <div className="grille">
      <${Vue} cls="l7" titre=${top ? `${titreEx(top)} في ${fN(top.exemplaires)} نسخة، يليه ${ex3[1] ? titreEx(ex3[1]) + ' في ' + fN(ex3[1].exemplaires) : ''}` : 'لا عنوان في 3 نسخ أو أكثر'}
        sous=${`العناوين التي لها 3 نسخ أو أكثر (${fN(ex3f.length)}${S.categorie ? ' في قسم ' + S.categorie : ''})، مع أول رقم تصنيف؛ مرّر الفأرة لرؤية كل الأرقام`}>
        <${Graphe} label="العناوين المتعددة النسخ" rendu=${w => html`<${BarresH} w=${w} ui=${ui} rows=${liste}
          etiquette=${titreEx} valeur=${r => r.exemplaires} texteValeur=${r => fN(r.exemplaires)}
          couleur=${(r, i) => (r === top ? C.petrole : C.clair)} sousEtq=${w > 480 ? (r => iso(cotes(r)[0]) + (cotes(r).length > 1 ? ' …' : '')) : null}
          infobulle=${r => [titreEx(r), [`${r.auteur || '—'} · ${r.categorie_ar}`, `${fN(r.exemplaires)} نسخة`, `الأرقام: ${cotes(r).join('، ')}`]]}
          propEtq=${0.55} maxEtq=${330} hauteur=${24} />`} />
        ${ex3f.length > 20 ? html`<button className="bouton secondaire plus" onClick=${() => setTous(!tous)}>${tous ? 'عرض العشرين الأولى فقط' : `عرض كل العناوين (${fN(ex3f.length)})`}</button>` : null}
      <//>
      <${Vue} cls="l5" titre=${`${fP(dist[0].titres / totT)} من العناوين في نسخة واحدة فقط`}
        sous="عدد العناوين حسب عدد نسخها؛ بالأزرق الداكن العناوين التي لها 3 نسخ أو أكثر"
        note=${`العنوان هنا = العنوان المنمّط + الجزء + القسم (${fN(totT)} عنوانا بهذا التعريف).`}>
        <${Graphe} label="توزيع عدد النسخ" rendu=${w => html`<${BarresV} w=${w} ui=${ui} rows=${dist} H=${240}
          etiquette=${r => (r.exemplaires === '1' ? 'نسخة' : r.exemplaires === '2' ? 'نسختان' : String(r.exemplaires).startsWith('5') ? '5 فأكثر' : `${r.exemplaires} نسخ`)}
          valeur=${r => r.titres} couleur=${(r, i) => (i >= 2 ? C.petrole : C.clair)}
          infobulle=${r => [`${r.exemplaires} نسخ`, [`${fN(r.titres)} عنوانا (${fP(r.titres / totT)})`]]} />`} />
      <//>
      <${Vue} titre=${pire ? `${fN(inc.length)} سلسلة ناقصة من ${fN(D.series.length)}: أكثرها نقصا «${pire.titre_oeuvre}» (${pluriel(pire.nb_manquants, 'جزء مفقود', 'أجزاء مفقودة')})` : 'كل السلاسل مكتملة'}
        sous="كل سطر سلسلة: المربعات الممتلئة أجزاء موجودة، والمنقطة بالأحمر أجزاء مفقودة (حتى آخر جزء موجود)"
        legende=${html`<div className="legende"><span><i style=${{ background: C.petrole }}></i>جزء موجود</span><span><i style=${{ background: '#fff', border: '1.5px dashed ' + C.alerte }}></i>جزء مفقود</span>
          <button aria-pressed=${voirCompletes} onClick=${() => setVoirCompletes(!voirCompletes)}>${voirCompletes ? '✓ ' : ''}إظهار السلاسل المكتملة أيضا</button></div>`}
        note="ملاحظة: لا نعرف عدد أجزاء السلسلة الكامل، بل آخر جزء موجود؛ قد تنقص أجزاء بعده.">
        <div className="tableau-wrap"><table className="t cartes">
          <thead><tr><th>السلسلة</th><th>المؤلف</th><th>القسم</th><th>الأجزاء</th><th>المفقود</th></tr></thead>
          <tbody>${seriesV.map(r => {
            const pres = new Set(r.volumes_presents.split(' ').map(Number));
            return html`<tr key=${r.titre_oeuvre + r.categorie_ar}>
              <td className="titre-livre" data-label="السلسلة">${r.titre_oeuvre}</td>
              <td data-label="المؤلف">${r.auteur || '—'}</td>
              <td data-label="القسم"><span className="badge">${r.categorie_ar}</span></td>
              <td data-label="الأجزاء"><div className="cases">${d3.range(1, r.dernier + 1).map(i => html`<span key=${i} className=${'case ' + (pres.has(i) ? 'pres' : 'manq')} title=${(pres.has(i) ? 'موجود: ج ' : 'مفقود: ج ') + i}>${i}</span>`)}</div></td>
              <td data-label="المفقود">${r.nb_manquants ? html`<b style=${{ color: C.alerte }}>${fN(r.nb_manquants)}</b>` : '—'}</td>
            </tr>`;
          })}</tbody>
        </table></div>
      <//>
    </div>
  </div>`;
}

// =====================================================================================  PAGE 6 · الفهرس
const estCote = q => /^\d+(\.\d+)?(-b)?$/.test(q);
function filtrerCatalogue(D, S) {
  const qT = S.titre.trim(), nT = normaliser(qT).split(' ').filter(Boolean);
  const nA = normaliser(S.auteur).split(' ').filter(Boolean);
  const cote = estCote(qT);
  const res = D.catalogue.filter(r => {
    if (S.famille && r.famille_ar !== S.famille) return false;
    if (S.categorie && r.categorie_ar !== S.categorie) return false;
    if (S.langue && r.langue !== S.langue) return false;
    if (cote) { if (qT.includes('.') ? (r.book_id !== qT && r.id_unique !== qT) : r.classe !== qT) return false; }
    else if (nT.length && !nT.every(t => r.recherche.includes(t))) return false;
    if (nA.length && !nA.every(t => r._auteur.includes(t))) return false;
    return true;
  });
  if (nT.length && !cote) {
    const q = nT.join(' ');
    const score = r => (r._titre === q ? 0 : r._titre.startsWith(q) ? 1 : r._titre.includes(q) ? 2 : 3);
    res.sort((a, b) => score(a) - score(b) || a.classe - b.classe || a._num - b._num);
  }
  return res;
}

function PageCatalogue({ D, S, ui }) {
  const [n, setN] = useState(30);
  const res = useMemo(() => filtrerCatalogue(D, S), [D, S.titre, S.auteur, S.famille, S.categorie, S.langue]);
  useEffect(() => setN(30), [S.titre, S.auteur, S.famille, S.categorie, S.langue]);
  const cats = useMemo(() => [...D.cu].filter(r => !S.famille || r.famille_ar === S.famille).sort((a, b) => a.categorie_ar.localeCompare(b.categorie_ar, 'ar')), [D, S.famille]);
  const actif = S.titre || S.auteur || S.famille || S.categorie || S.langue;
  const nTitres = new Set(res.map(r => r._titre + '|' + r.categorie_ar)).size;
  const surSubmit = e => { e.preventDefault(); document.getElementById('resultats')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
  return html`<div>
    <h1 className="titre-page">أين هذا الكتاب؟ ابحث بالعنوان أو المؤلف أو رقم التصنيف</h1>
    <p className="chapeau">البحث يتسامح مع الهمزات والتشكيل والتاء المربوطة والألف المقصورة: «اجاثا كريستى» تجد «أجاثا كريستي». ولإيجاد كتاب برقمه اكتب رقم التصنيف كاملا (مثلا 810.367) أو رقم القسم وحده (مثلا 810).</p>
    <section className="carte">
      <form className="recherche" role="search" onSubmit=${surSubmit}>
        <div className="champ"><label htmlFor="f-titre">العنوان أو رقم التصنيف</label>
          <input id="f-titre" type="search" placeholder="مثلا: الايام أو 810.367" value=${S.titre} onInput=${e => ui.set({ titre: e.target.value })} autoComplete="off" /></div>
        <div className="champ"><label htmlFor="f-auteur">المؤلف</label>
          <input id="f-auteur" type="search" placeholder="مثلا: طه حسين" value=${S.auteur} onInput=${e => ui.set({ auteur: e.target.value })} autoComplete="off" /></div>
        <div className="champ"><label htmlFor="f-cat">القسم</label>
          <select id="f-cat" className=${S.categorie ? 'actif' : ''} value=${S.categorie || ''} onChange=${e => ui.choisirCategorie(e.target.value || null, true)}>
            <option value="">كل الأقسام</option>
            ${cats.map(r => html`<option key=${r.categorie_ar} value=${r.categorie_ar}>${r.categorie_ar}</option>`)}
          </select></div>
        <div className="champ"><label htmlFor="f-fam">العائلة</label>
          <select id="f-fam" className=${S.famille ? 'actif' : ''} value=${S.famille || ''} onChange=${e => ui.choisirFamille(e.target.value || null, true)}>
            <option value="">كل العائلات</option>
            ${FAMILLES.map(([f]) => html`<option key=${f} value=${f}>${f}</option>`)}
          </select></div>
        <div className="champ"><label htmlFor="f-lang">اللغة</label>
          <select id="f-lang" className=${S.langue ? 'actif' : ''} value=${S.langue || ''} onChange=${e => ui.set({ langue: e.target.value || null })}>
            <option value="">كل اللغات</option>
            ${D.langues.map(l => html`<option key=${l.langue} value=${l.langue}>${l.langue_ar}</option>`)}
          </select></div>
        <button className="bouton" type="submit">بحث</button>
      </form>
    </section>

    <div id="resultats" className="outils">
      <p className="compte" aria-live="polite"><b>${fN(res.length)}</b> ${res.length === 1 ? 'نسخة' : 'نسخة'} ${actif ? `مطابقة (${fN(nTitres)} عنوانا)` : 'في الفهرس'}</p>
      ${actif ? html`<button className="bouton secondaire" onClick=${ui.toutEffacer}>مسح البحث والمرشحات</button>` : null}
    </div>
    ${res.length === 0 ? html`<p className="carte vide">لا نتيجة. جرّب كلمة واحدة من العنوان، أو احذف أحد المرشحات.</p>` : html`
    <div className="tableau-wrap"><table className="t cartes">
      <thead><tr><th>رقم التصنيف</th><th>العنوان</th><th>المؤلف</th><th>القسم</th><th>نسخ العنوان</th></tr></thead>
      <tbody>${res.slice(0, n).map(r => html`<tr key=${r.id_unique}>
        <td data-label="رقم التصنيف"><span className="cote">${r.id_unique}</span></td>
        <td className="titre-livre" data-label="العنوان">${r.title || html`<span className="vide">بلا عنوان</span>`} ${r.a_verifier ? html`<span className="badge alerte" title=${r.motif_ar}>تحتاج مراجعة</span>` : null}</td>
        <td data-label="المؤلف">${r.auteur_reference || html`<span className="vide">غير مذكور</span>`}</td>
        <td data-label="القسم"><span className="badge">${r.categorie_ar}</span></td>
        <td data-label="نسخ العنوان">${fN(r.exemplaires_du_titre)}</td>
      </tr>`)}</tbody>
    </table></div>
    ${res.length > n ? html`<button className="bouton secondaire plus" onClick=${() => setN(n + 30)}>عرض ${fN(Math.min(30, res.length - n))} نتيجة أخرى (من ${fN(res.length - n)})</button>` : null}`}
  </div>`;
}

// =====================================================================================  PAGE 7 · الجودة
const REGLES_AR = {
  'R1': 'حذف كلمة «ضمان» الزائدة الملتصقة بكلمة «مال» (خطأ إدخال متكرر)',
  'R2': 'حذف المسافات الزائدة',
  'R3': 'حذف مؤلف وهمي (نقاط أو شرطات فقط)',
};
const CONSEIL = {
  'auteur/titre décalés': 'المؤلف ينتمي إلى كتاب آخر: انظر الكتاب في الرف وأعد كتابة المؤلف',
  'auteur manquant': 'أضف اسم المؤلف من غلاف الكتاب',
  'volume dans le champ auteur': 'انقل رقم الجزء إلى العنوان واكتب المؤلف',
  'cote en double': 'رقمان متطابقان لكتابين: أعط أحدهما رقما جديدا',
  'titre manquant': 'أضف العنوان من غلاف الكتاب',
};

function exporterCSV(rows, D) {
  // La cote est écrite ="840.10" : Excel, LibreOffice et Google Sheets la gardent alors en texte (840.10 ne devient pas 840.1).
  const esc = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const lignes = [['رقم التصنيف', 'القسم', 'سبب المراجعة', 'ما العمل', 'العنوان الحالي', 'المؤلف الحالي', 'motif'].map(esc).join(',')]
    .concat(rows.map(r => [`="${r.id_unique}"`, r.categorie_ar, r.motif_ar, CONSEIL[r.motif_verification] || '', r.title, r.author, r.motif_verification].map((v, i) => (i === 0 ? v : esc(v))).join(',')));
  const blob = new Blob(['\ufeff' + lignes.join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `بطاقات_للمراجعة_${D.date}.csv`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

function PageQualite({ D, S, ui }) {
  const an = D.anomalies, apc = D.apc, motifs = D.motifsFr;
  const parMotif = motifs.map(m => ({ m, ar: D.motifAr[m] || m, n: d3.sum(apc, r => r[m]) })).filter(d => d.n > 0).sort((a, b) => b.n - a.n);
  const lignes = apc.map(r => ({ cat: r.categorie_ar, tot: d3.sum(motifs, m => r[m]), r })).filter(d => d.tot > 0).sort((a, b) => b.tot - a.tot);
  const max = d3.max(lignes, d => d3.max(parMotif, p => d.r[p.m])) || 1;
  const col = sequentiel(max);
  const [q, setQ] = useState('');
  const nq = normaliser(q);
  const liste = an.filter(r => (!S.categorie || r.categorie_ar === S.categorie) && (!S.motif || r.motif_verification === S.motif)
    && (!nq || normaliser(`${r.id_unique} ${r.title} ${r.author}`).includes(nq) || r.id_unique.includes(q.trim())));
  const total = D.cc.fiches_a_verifier, part = total / D.cc.exemplaires;
  const choisirMotif = m => ui.set(s => ({ motif: s.motif === m ? null : m }));
  const j = D.journal;
  const regles = d3.rollups(j, v => v.length, r => r.regle.split(' ')[0]);
  return html`<div>
    <h1 className="titre-page">${`${fN(total)} بطاقة تحتاج مراجعة المتطوعين، ${parMotif[0] ? `أغلبها (${fN(parMotif[0].n)}) ${parMotif[0].ar}` : ''}`}</h1>
    <p className="chapeau">ما الذي يجب تصحيحه في الفهرس؟ هذه البطاقات لم تُصحَّح تلقائيا لأن التصحيح يحتاج النظر إلى الكتاب نفسه.</p>
    <div className="grille">
      <div className="l4" style=${{ display: 'grid', gap: '16px', alignContent: 'start' }}>
        <${Tuile} alerte principale chiffre=${fN(total)} libelle="بطاقة تحتاج مراجعة" contexte=${`أي ${fP(part)} من ${fN(D.cc.exemplaires)} نسخة في الفهرس`} />
        <${Vue} titre=${parMotif[0] ? `${parMotif[0].ar}: ${fN(parMotif[0].n)} بطاقة من ${fN(total)}` : 'لا بطاقة للمراجعة'} sous="عدد البطاقات حسب سبب المراجعة؛ انقر لتصفية القائمة">
          <${Graphe} label="البطاقات حسب السبب" rendu=${w => html`<${BarresH} w=${w} ui=${ui} rows=${parMotif}
            etiquette=${d => d.ar} valeur=${d => d.n} couleur=${(d, i) => (i === 0 ? C.petrole : C.clair)}
            attenue=${d => S.motif && d.m !== S.motif} surClic=${d => choisirMotif(d.m)}
            infobulle=${d => [d.ar, [`${fN(d.n)} بطاقة`, CONSEIL[d.m] || '']]} propEtq=${0.55} maxEtq=${190} hauteur=${30} />`} />
        <//>
      </div>
      <${Vue} cls="l8" titre=${lignes[0] ? `${lignes[0].cat} أكثر الأقسام حاجة للمراجعة: ${pluriel(lignes[0].tot, 'بطاقة', 'بطاقة')}` : '—'}
        sous="عدد البطاقات حسب القسم وسبب المراجعة (الأقسام التي فيها بطاقة واحدة على الأقل)؛ انقر على خانة لتصفية القائمة">
        <div className="tableau-wrap"><table className="t chaleur">
          <thead><tr><th>القسم</th>${parMotif.map(p => html`<th key=${p.m} style=${{ whiteSpace: 'normal', minWidth: '84px', fontSize: '13px' }}>${p.ar}</th>`)}<th>المجموع</th></tr></thead>
          <tbody>${lignes.map(d => html`<tr key=${d.cat} style=${{ opacity: S.categorie && S.categorie !== d.cat ? 0.35 : 1 }}>
            <td><button className="pastille" style=${{ background: 'transparent', padding: 0, color: C.texte, fontWeight: 600 }} onClick=${() => ui.choisirCategorie(d.cat)}>${d.cat}</button></td>
            ${parMotif.map(p => {
              const v = d.r[p.m];
              return html`<td key=${p.m} className=${v ? 'cliquable' : ''} onClick=${v ? () => ui.set({ categorie: d.cat, famille: null, motif: p.m }) : null}
                style=${{ background: v ? col(v) : '#fff', color: v ? texteSur(v, max) : C.texte2, textAlign: 'center', fontWeight: v ? 700 : 400, outline: S.categorie === d.cat && S.motif === p.m ? '2px solid ' + C.texte : 'none' }}>${v ? fN(v) : '·'}</td>`;
            })}
            <td style=${{ textAlign: 'center', fontWeight: 700 }}>${fN(d.tot)}</td>
          </tr>`)}</tbody>
        </table></div>
      <//>

      <${Vue} titre=${`قائمة البطاقات للتصحيح: ${fN(liste.length)} بطاقة${S.categorie || S.motif ? ' (بعد التصفية)' : ''}`}
        sous="لكل بطاقة: رقم التصنيف، السبب، وما يجب فعله. يمكن تصدير القائمة المعروضة وطباعتها للمتطوعين.">
        <div className="outils">
          <div className="champ" style=${{ flex: '1 1 260px', maxWidth: '420px' }}><label htmlFor="q-an">بحث في القائمة</label>
            <input id="q-an" type="search" placeholder="رقم تصنيف، عنوان أو مؤلف" value=${q} onInput=${e => setQ(e.target.value)} /></div>
          <div style=${{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'end' }}>
            ${S.motif ? html`<button className="pastille" onClick=${() => ui.set({ motif: null })}>السبب: <b>${D.motifAr[S.motif]}</b> ✕</button>` : null}
            <button className="bouton" onClick=${() => exporterCSV(liste, D)}>تصدير القائمة (CSV)</button>
          </div>
        </div>
        <div className="tableau-wrap" style=${{ maxHeight: '560px', overflowY: 'auto' }}><table className="t cartes">
          <thead><tr><th>رقم التصنيف</th><th>السبب</th><th>ما العمل</th><th>العنوان الحالي</th><th>المؤلف الحالي</th><th>القسم</th></tr></thead>
          <tbody>${liste.map(r => html`<tr key=${r.id_unique}>
            <td data-label="رقم التصنيف"><span className="cote">${r.id_unique}</span></td>
            <td data-label="السبب"><span className="badge alerte">${r.motif_ar}</span></td>
            <td data-label="ما العمل" style=${{ fontSize: '13px', color: C.texte2 }}>${CONSEIL[r.motif_verification] || ''}</td>
            <td className="titre-livre" data-label="العنوان">${r.title || html`<span className="vide">فارغ</span>`}</td>
            <td data-label="المؤلف">${r.author || html`<span className="vide">فارغ</span>`}</td>
            <td data-label="القسم">${r.categorie_ar}</td>
          </tr>`)}</tbody>
        </table></div>
      <//>

      <${Vue} titre=${`${pluriel(j.length, 'تصحيح تلقائي', 'تصحيحا تلقائيا')} آمنا أجراه البرنامج، وكلها مسجلة هنا`}
        sous=${`القواعد: ${regles.map(([k, n]) => `${REGLES_AR[k] || k} (${fN(n)})`).join('؛ ')}`}
        note="البرنامج (prep.py) يصحح فقط ما لا يحتمل الخطأ، ويترك كل ما يحتاج النظر إلى الكتاب للمتطوعين (القائمة أعلاه).">
        <div className="tableau-wrap"><table className="t cartes">
          <thead><tr><th>رقم التصنيف</th><th>الخانة</th><th>قبل</th><th>بعد</th><th>القاعدة</th></tr></thead>
          <tbody>${j.map((r, i) => html`<tr key=${i}>
            <td data-label="رقم التصنيف"><span className="cote">${r.book_id}</span></td>
            <td data-label="الخانة">${r.champ === 'title' ? 'العنوان' : r.champ === 'author' ? 'المؤلف' : r.champ}</td>
            <td data-label="قبل" style=${{ color: C.texte2, textDecoration: 'line-through' }}>${r.avant || '—'}</td>
            <td className="titre-livre" data-label="بعد">${r.apres || html`<span className="vide">فارغ</span>`}</td>
            <td data-label="القاعدة" style=${{ fontSize: '13px' }}>${REGLES_AR[r.regle.split(' ')[0]] || r.regle}</td>
          </tr>`)}</tbody>
        </table></div>
      <//>
    </div>
  </div>`;
}

// =====================================================================================  application
const PAGES = [
  { id: 'synthese', nom: 'الملخص', Comp: PageSynthese },
  { id: 'fonds', nom: 'الرصيد', Comp: PageFonds },
  { id: 'usage', nom: 'الاستخدام', Comp: PageUsage },
  { id: 'temps', nom: 'الإعارات عبر الزمن', Comp: PageTemps },
  { id: 'rayons', nom: 'الرفوف', Comp: PageRayons },
  { id: 'catalogue', nom: 'الفهرس', Comp: PageCatalogue },
  { id: 'qualite', nom: 'الجودة', Comp: PageQualite },
];
const pageDuHash = () => { const h = location.hash.slice(1); return PAGES.some(p => p.id === h) ? h : 'synthese'; };

function Infobulle({ s }) {
  if (!s) return null;
  const larg = 300;
  const left = Math.max(8, Math.min(window.innerWidth - larg - 8, s.x - larg - 14));
  const top = Math.min(window.innerHeight - 120, s.y + 14);
  return html`<div className="infobulle" style=${{ left, top }} role="tooltip">
    <b>${s.titre}</b>${(s.lignes || []).filter(Boolean).map((l, i) => html`<div key=${i}>${l}</div>`)}
  </div>`;
}

function App() {
  const [D, setD] = useState(null);
  const [err, setErr] = useState(null);
  const [S, setS] = useState(() => ({ page: pageDuHash(), famille: null, categorie: null, langue: null, titre: '', auteur: '', motif: null, survol: null }));
  const set = useCallback(p => setS(s => ({ ...s, ...(typeof p === 'function' ? p(s) : p) })), []);

  useEffect(() => { charger().then(setD).catch(e => { console.error(e); setErr(e); }); }, []);
  useEffect(() => {
    const f = () => set({ page: pageDuHash(), survol: null });
    window.addEventListener('hashchange', f);
    return () => window.removeEventListener('hashchange', f);
  }, []);
  useEffect(() => {
    const p = PAGES.find(p => p.id === S.page);
    document.title = `${p.nom} · لوحة متابعة مكتبة اقرأ معي`;
  }, [S.page]);

  // Les actions communes : chaque vue les appelle, l'état reste ici.
  const ui = useMemo(() => ({
    set,
    tip: (e, titre, lignes) => set({ survol: { x: e.clientX, y: e.clientY, titre, lignes } }),
    tipOff: () => set({ survol: null }),
    choisirCategorie: (c, force) => set(s => ({ categorie: force ? c : (s.categorie === c ? null : c), famille: null })),
    choisirFamille: (f, force) => set(s => {
      const fam = force ? f : (s.famille === f ? null : f);
      const garder = s.categorie && D && D.famDeCat[s.categorie] === fam;
      return { famille: fam, categorie: garder ? s.categorie : null };
    }),
    toutEffacer: () => set({ famille: null, categorie: null, langue: null, titre: '', auteur: '', motif: null }),
  }), [set, D]);

  if (err) return html`<div className="erreur"><b>تعذر تحميل البيانات.</b><br />Impossible de lire les fichiers de data/. Ouvrez le tableau de bord par un serveur (python3 -m http.server) et non en double-cliquant sur index.html.<br /><small>${String(err)}</small></div>`;
  if (!D) return html`<div className="chargement">جارٍ تحميل البيانات…</div>`;

  const page = PAGES.find(p => p.id === S.page);
  const langueAr = S.langue && (D.langues.find(l => l.langue === S.langue) || {}).langue_ar;
  const filtres = S.famille || S.categorie || S.langue || S.motif;
  return html`
    <header className="entete">
      <div className="entete-int">
        <a className="logo" href="#synthese" aria-label="اقرأ معي، الصفحة الأولى"><img src="img/logo.png" alt="شعار مكتبة اقرأ معي" width="62" height="46" />
          <span>لوحة متابعة المكتبة<small>${`البيانات حتى ${fDate(D.date)}`}</small></span></a>
        <nav className="menu" aria-label="صفحات اللوحة">
          ${PAGES.map(p => html`<a key=${p.id} href=${'#' + p.id} aria-current=${p.id === S.page ? 'page' : null}>${p.nom}</a>`)}
        </nav>
      </div>
    </header>
    ${filtres ? html`<div className="filtres-actifs" aria-live="polite">
      <span>التحديد في كل الصفحات:</span>
      ${S.famille ? html`<button className="pastille" onClick=${() => set({ famille: null })}><i style=${{ width: '10px', height: '10px', borderRadius: '2px', background: coulFam(S.famille), display: 'inline-block' }}></i>العائلة: <b>${S.famille}</b> ✕</button>` : null}
      ${S.categorie ? html`<button className="pastille" onClick=${() => set({ categorie: null })}>القسم: <b>${S.categorie}</b> ✕</button>` : null}
      ${S.langue ? html`<button className="pastille" onClick=${() => set({ langue: null })}>اللغة: <b>${langueAr}</b> ✕</button>` : null}
      ${S.motif ? html`<button className="pastille" onClick=${() => set({ motif: null })}>السبب: <b>${D.motifAr[S.motif]}</b> ✕</button>` : null}
      ${S.categorie && S.page !== 'catalogue' ? html`<a href="#catalogue" style=${{ fontWeight: 600 }}>كتب هذا القسم في الفهرس ←</a>` : null}
    </div>` : null}
    <main id="contenu">
      <${page.Comp} D=${D} S=${S} ui=${ui} />
    </main>
    <footer className="pied">
      <p><b>المصدر:</b> مكتبة اقرأ معي، نواكشوط · <b>تاريخ البيانات:</b> ${fDate(D.date)} · <b>الترخيص:</b> <span className="num">CC BY 4.0</span> · لا بيانات عن المستعيرين؛ الإعارات حسب القسم لا حسب العنوان.</p>
      <p>إعداد: <span className="num">Aliyine Sidahmed Wedad (22086)</span> · مادة سرد البيانات، DEML ${iso('2026–2027')} · تُحدَّث اللوحة بإعادة تشغيل <span className="num">prep.py</span> (انظر LISEZMOI).</p>
    </footer>
    <${Infobulle} s=${S.survol} />`;
}

ReactDOM.createRoot(document.getElementById('app')).render(html`<${App} />`);
