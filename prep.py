"""Préparation des tables du tableau de bord (TP 6). Usage : python prep.py <dossier data> <dossier sortie>"""
import pandas as pd, numpy as np, re, unicodedata, sys, os
from difflib import SequenceMatcher

DATA, OUT = sys.argv[1].rstrip('/') + '/', sys.argv[2].rstrip('/') + '/'
os.makedirs(OUT, exist_ok=True)

TASHKIL = re.compile(r'[\u0610-\u061A\u064B-\u065F\u0670\u0640]')
def normaliser(texte):
    s = unicodedata.normalize('NFKC', str(texte))
    s = TASHKIL.sub('', s)
    s = re.sub('[أإآٱ]', 'ا', s)
    s = s.replace('ى', 'ي').replace('ة', 'ه').replace('ؤ', 'و').replace('ئ', 'ي')
    s = re.sub(r'[^\w\s]', ' ', s)
    return re.sub(r'\s+', ' ', s).strip().lower()

books = pd.read_csv(DATA + 'books.csv', dtype=str, keep_default_na=False)
corr = pd.read_csv(DATA + 'categories_ar_fr.csv', dtype=str)
cat = pd.read_csv(DATA + 'categories.csv')

# ---------------------------------------------------------------- nettoyage (règles sûres, journalisées)
p = books.copy(); journal = []
def regle(masque, champ, f, nom):
    for i in p.index[masque]:
        avant = p.at[i, champ]; apres = f(avant)
        if apres != avant:
            journal.append([p.at[i, 'book_id'], champ, avant, apres, nom]); p.at[i, champ] = apres
for champ in ['title', 'author']:
    regle(p[champ].str.contains('ضمان مال'), champ, lambda s: s.replace('ضمان مال', 'مال').replace('ماليفي', 'مالي في'), 'R1 artefact ضمان مال')
    regle(p[champ].ne(''), champ, lambda s: re.sub(r'\s+', ' ', s).strip(), 'R2 espaces')
regle(p.author.str.fullmatch(r'[\.\-\s]+'), 'author', lambda s: '', 'R3 auteur fictif vidé')

p['classe'] = p.book_id.str.split('.').str[0]
p['numero'] = p.book_id.str.split('.').str[1]
p['id_unique'] = p.book_id.where(p.groupby('book_id').cumcount() == 0, p.book_id + '-b')
p = p.merge(corr, left_on='category', right_on='categorie_ar', how='left').drop(columns=['categorie_ar', 'classe_y']).rename(columns={'classe_x': 'classe', 'category': 'categorie_ar'})
p['langue'] = np.where(p.title.str.contains('[\u0600-\u06FF]'), 'ar', 'latin (autre)')
p.loc[p.classe == '410', 'langue'] = 'fr'
p.loc[p.classe == '420', 'langue'] = 'en'
LANGUE_AR = {'ar': 'العربية', 'fr': 'الفرنسية', 'en': 'الإنجليزية', 'latin (autre)': 'أخرى (حروف لاتينية)'}
p['langue_ar'] = p.langue.map(LANGUE_AR)

VOL = re.compile(r'\s*(?:ج|جزء|الجزء|المجلد|مجلد|الملجد)\s*\.?\s*(\d+|الأول|الثاني|الثالث|الرابع|الخامس|السادس|السابع|الثامن)?\s*$|\s+(\d{1,2})\s*$')
def coupe(t):
    m = VOL.search(t)
    return (t[:m.start()].strip(), m.group(1) or m.group(2)) if m and (m.group(1) or m.group(2)) else (t, '')
p[['titre_oeuvre', 'volume']] = pd.DataFrame(p.title.map(coupe).tolist(), index=p.index)
p['titre_norm'] = p.titre_oeuvre.map(normaliser)
p['auteur_norm'] = p.author.map(normaliser)

# Regroupement d'auteurs : table validée à la main (clé normalisée -> forme de référence)
VARIANTES = {
    'اجاثا كريستي': 'أجاثا كريستي', 'اجاثا كريسي': 'أجاثا كريستي', 'اغاثا كريسي': 'أجاثا كريستي', 'اغاثا كريستي': 'أجاثا كريستي', 'اغاثا اكريستي': 'أجاثا كريستي', 'اجاثا اكريستي': 'أجاثا كريستي',
    'دوستويفسكي': 'دوستويفسكي', 'دوستوفسكي': 'دوستويفسكي', 'دوسويفسكي': 'دوستويفسكي',
    'ديل كارنجي': 'ديل كارنيجي', 'ديل كارنيجي': 'ديل كارنيجي', 'ديل كارينجي': 'ديل كارنيجي', 'ديل كرانجي': 'ديل كارنيجي', 'ديك كارنجي': 'ديل كارنيجي', 'دايل كارنجي': 'ديل كارنيجي',
    'احمد بن تيميه': 'ابن تيمية', 'ابن تيميه': 'ابن تيمية', 'بن تيميه': 'ابن تيمية', 'ابن تيمه': 'ابن تيمية', 'مجموعه فتاوي ابن تيميه': 'ابن تيمية',
    'باولو كويلو': 'باولو كويلو', 'باولو كويلهو': 'باولو كويلو', 'باولو كويليو': 'باولو كويلو',
    'احمد فال الدين': 'أحمد فال ولد الدين', 'احمد فال ولد الدين': 'أحمد فال ولد الدين',
    'علي محمد الصلابي': 'علي محمد الصلابي', 'د علي محمد الصلابي': 'علي محمد الصلابي', 'علي الصلابي': 'علي محمد الصلابي', 'دزعلي محمد محمد الصلابي': 'علي محمد الصلابي',
    'المنفلوطي': 'مصطفى لطفي المنفلوطي', 'مصطفي المنفلوطي': 'مصطفى لطفي المنفلوطي', 'منفلوطي': 'مصطفى لطفي المنفلوطي',
    'بن الحجر العسقلاني': 'ابن حجر العسقلاني', 'ابن حجر العسقلاني': 'ابن حجر العسقلاني', 'احمد بن علي بن حجر العسقلاني': 'ابن حجر العسقلاني', 'حجر العسقلاني': 'ابن حجر العسقلاني', 'العسقلاني': 'ابن حجر العسقلاني', 'بن حجر العسقلاني': 'ابن حجر العسقلاني',
    'احلام مستغانمي': 'أحلام مستغانمي', 'احلام مستغانم': 'أحلام مستغانمي', 'مستغانمي': 'أحلام مستغانمي', 'احلامزلا مستغانمي': 'أحلام مستغانمي',
    'جرجي زيدان': 'جرجي زيدان', 'جزجي زيدان': 'جرجي زيدان',
    'ادهم الشرقاوي': 'أدهم الشرقاوي', 'ادهم شرقاوي': 'أدهم الشرقاوي',
    'فريد الانصاري': 'فريد الأنصاري', 'فريده الانصاري': 'فريد الأنصاري',
    'ايمن العتوم': 'أيمن العتوم', 'ايمن عتوم': 'أيمن العتوم',
    'مصطفي محمود': 'مصطفى محمود', 'د مصطفي محمود': 'مصطفى محمود',
    'عايض القرني': 'عائض القرني', 'عاىض القرني': 'عائض القرني', 'عاءض القرني': 'عائض القرني', 'عايد القرني': 'عائض القرني',
    'نجيب الكيلاني': 'نجيب الكيلاني', 'نجيب محفوظ': 'نجيب محفوظ', 'ابراهيم الفقي': 'إبراهيم الفقي',
    'كارلوس زافون': 'كارلوس زافون', 'اليف شفق': 'إليف شفق', 'يوسف زيدان': 'يوسف زيدان', 'طه حسين': 'طه حسين',
    'احمد اسلم': 'أحمد ولد إسلم', 'احمد ولد اسلم': 'أحمد ولد إسلم', 'احمد ولد اسم': 'أحمد ولد إسلم',
    'ستيفن ار كوفي': 'ستيفن كوفي', 'جورج اورويل': 'جورج أورويل', 'جورج اوويل': 'جورج أورويل',
    'غابريال ماركيز': 'غابرييل غارسيا ماركيز', 'غابرييل ماركيز': 'غابرييل غارسيا ماركيز', 'غابريل غارسيا ماركيز': 'غابرييل غارسيا ماركيز', 'غاربيل ماركيز': 'غابرييل غارسيا ماركيز', 'ماركيز': 'غابرييل غارسيا ماركيز',
}
p['auteur_reference'] = p.auteur_norm.map(VARIANTES).fillna(p.author)

# Signalements (non corrigés)
ZONES = [('820', 3, 15), ('900', 30, 37), ('900', 55, 75), ('10', 72, 91), ('100', 9, 41)]
num = pd.to_numeric(p.numero, errors='coerce')
decale = pd.Series(False, index=p.index)
for cl, a, b in ZONES:
    decale |= (p.classe == cl) & num.between(a, b)
p['motif_verification'] = ''
p.loc[decale, 'motif_verification'] = 'auteur/titre décalés'
p.loc[p.author.eq(''), 'motif_verification'] = 'auteur manquant'
p.loc[p.author.str.contains('الجزء|المجلد'), 'motif_verification'] = 'volume dans le champ auteur'
p.loc[p.book_id.duplicated(keep=False), 'motif_verification'] = 'cote en double'
p.loc[p.title.eq(''), 'motif_verification'] = 'titre manquant'
MOTIF_AR = {'auteur/titre décalés': 'المؤلف لا يطابق العنوان', 'auteur manquant': 'المؤلف غير مذكور', 'volume dans le champ auteur': 'رقم الجزء في خانة المؤلف', 'cote en double': 'رقم تصنيف مكرر', 'titre manquant': 'العنوان غير مذكور'}
p['motif_ar'] = p.motif_verification.map(MOTIF_AR).fillna('')
p['a_verifier'] = p.motif_verification.ne('')
p['recherche'] = (p.titre_norm + ' ' + p.auteur_norm + ' ' + p.auteur_reference.map(normaliser) + ' ' + p.book_id).str.strip()
p['exemplaires_du_titre'] = p.groupby(['titre_norm', 'volume', 'categorie_ar']).id_unique.transform('size')

cols = ['id_unique', 'book_id', 'classe', 'numero', 'categorie_ar', 'categorie_fr', 'famille_ar', 'famille_fr', 'langue', 'langue_ar',
        'title', 'author', 'auteur_reference', 'titre_oeuvre', 'volume', 'exemplaires_du_titre', 'a_verifier', 'motif_verification', 'motif_ar', 'recherche']
p[cols].to_csv(OUT + 'catalogue.csv', index=False)
pd.DataFrame(journal, columns=['book_id', 'champ', 'avant', 'apres', 'regle']).to_csv(OUT + 'journal_nettoyage.csv', index=False)

# ---------------------------------------------------------------- catégories : fonds et usage
g = p.groupby('categorie_fr').agg(titres=('titre_norm', 'nunique'), auteurs=('auteur_reference', lambda s: s[s != ''].nunique()),
                                   a_verifier=('a_verifier', 'sum'), part_arabe=('langue', lambda s: round((s == 'ar').mean(), 3))).reset_index()
u = cat.merge(corr, left_on='categorie', right_on='categorie_fr').merge(g, on='categorie_fr').drop(columns='categorie')
MOIS_2026 = 9 + 17 / 31          # données arrêtées au 17 octobre 2026
u['prets_par_livre'] = (u.prets / u.livres).round(2)
u['part_fonds'] = (u.livres / u.livres.sum()).round(4)
u['part_prets'] = (u.prets / u.prets.sum()).round(4)
u['ecart_points'] = ((u.part_prets - u.part_fonds) * 100).round(1)
u['prets_mois_2024'] = (u.prets_2024 / 12).round(2)
u['prets_mois_2025'] = (u.prets_2025 / 12).round(2)
u['prets_mois_2026'] = (u.prets_2026 / MOIS_2026).round(2)
moy = u.prets.sum() / u.livres.sum()
u['quadrant'] = np.select(
    [(u.livres < 100) & (u.prets_par_livre >= moy), (u.livres >= 100) & (u.prets_par_livre >= moy), (u.livres >= 100) & (u.prets_par_livre < moy)],
    ['à renforcer', 'pilier', 'à réévaluer'], 'niche')
QUAD_AR = {'à renforcer': 'يستحق التعزيز', 'pilier': 'ركيزة', 'à réévaluer': 'يحتاج مراجعة', 'niche': 'قسم صغير قليل الإعارة'}
u['quadrant_ar'] = u.quadrant.map(QUAD_AR)
u['pct_a_verifier'] = (u.a_verifier / u.livres).round(3)
u = u.sort_values('prets', ascending=False)
u.to_csv(OUT + 'categories_usage.csv', index=False)

fam = u.groupby(['famille_fr', 'famille_ar']).agg(livres=('livres', 'sum'), prets=('prets', 'sum')).reset_index()
fam['part_fonds'] = (fam.livres / fam.livres.sum()).round(4); fam['part_prets'] = (fam.prets / fam.prets.sum()).round(4)
fam['prets_par_livre'] = (fam.prets / fam.livres).round(2)
fam.sort_values('livres', ascending=False).to_csv(OUT + 'familles.csv', index=False)

lg = p.groupby(['langue', 'langue_ar']).size().rename('livres').reset_index()
lg['part'] = (lg.livres / lg.livres.sum()).round(4)
lg.sort_values('livres', ascending=False).to_csv(OUT + 'langues.csv', index=False)

# ---------------------------------------------------------------- auteurs, exemplaires, séries
a = p[p.author.ne('') & ~p.a_verifier].groupby('auteur_reference').agg(
    exemplaires=('id_unique', 'size'), titres=('titre_norm', 'nunique'), categorie_principale=('categorie_ar', lambda s: s.mode()[0]),
    ecritures=('author', lambda s: ' | '.join(sorted(set(s))))).reset_index()
a = a[~a.auteur_reference.isin(['مجموعة', 'مجموعة باحثين', 'مجموعة مؤلفين'])]
a.sort_values(['titres', 'exemplaires'], ascending=False).head(40).to_csv(OUT + 'auteurs_top.csv', index=False)

ok = p[p.title != '']
ex = (ok.groupby(['titre_oeuvre', 'volume', 'categorie_ar', 'categorie_fr'])
        .agg(exemplaires=('id_unique', 'size'), auteur=('auteur_reference', 'first'), cotes=('id_unique', ' '.join)).reset_index()
        .query('exemplaires >= 2').sort_values('exemplaires', ascending=False))
ex.to_csv(OUT + 'exemplaires.csv', index=False)
dist = ok.groupby(['titre_norm', 'volume', 'categorie_ar']).size().clip(upper=5).value_counts().sort_index()
pd.DataFrame({'exemplaires': ['1', '2', '3', '4', '5 et plus'], 'titres': dist.values}).to_csv(OUT + 'exemplaires_distribution.csv', index=False)

v = ok[ok.volume.str.fullmatch(r'\d+')].assign(n=lambda d: d.volume.astype(int))
def manquants(s):
    pres = set(s); return ' '.join(str(i) for i in range(1, max(pres) + 1) if i not in pres)
se = v.groupby('titre_norm').agg(titre_oeuvre=('titre_oeuvre', 'first'), categorie_ar=('categorie_ar', 'first'), auteur=('auteur_reference', 'first'),
        volumes_presents=('n', lambda s: ' '.join(map(str, sorted(set(s))))), volumes_manquants=('n', manquants),
        nb_presents=('n', 'nunique'), dernier=('n', 'max')).reset_index(drop=True)
se = se[((se.nb_presents > 1) | (se.volumes_manquants != '')) & (se.dernier <= np.where(se.nb_presents > 1, 30, 10))]
se['nb_manquants'] = se.volumes_manquants.str.split().str.len().fillna(0).astype(int)
se['complete'] = se.nb_manquants.eq(0)
se.sort_values('nb_manquants', ascending=False).to_csv(OUT + 'series.csv', index=False)

an = p[p.a_verifier][['id_unique', 'categorie_ar', 'motif_verification', 'motif_ar', 'author', 'title']]
an.to_csv(OUT + 'anomalies.csv', index=False)
pd.crosstab(p.categorie_ar, p.motif_verification.replace('', 'aucune')).reset_index().to_csv(OUT + 'anomalies_par_categorie.csv', index=False)

# ---------------------------------------------------------------- prêts dans le temps
m = pd.read_csv(DATA + 'prets-mois.csv')
m['date'] = m.mois + '-01'
m['annee'] = m.mois.str[:4]; m['mois_num'] = m.mois.str[5:].astype(int)
m['moyenne_3_mois'] = m.prets.rolling(3, center=True, min_periods=2).mean().round(1)
m['mois_incomplet'] = m.mois.eq('2026-10')
MOIS_AR = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر']
m['mois_ar'] = m.mois_num.map(lambda i: MOIS_AR[i - 1])
m.to_csv(OUT + 'prets_mois.csv', index=False)

j = pd.read_csv(DATA + 'prets-jour.csv', parse_dates=['date'])
cal = pd.DataFrame({'date': pd.date_range('2024-01-01', '2026-10-17')}).merge(j, how='left').fillna({'prets': 0})
cal['prets'] = cal.prets.astype(int)
JOURS_FR = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche']
JOURS_AR = ['الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت', 'الأحد']
cal['jour_semaine'] = cal.date.dt.dayofweek.map(lambda i: JOURS_FR[i]); cal['jour_ar'] = cal.date.dt.dayofweek.map(lambda i: JOURS_AR[i])
cal['semaine'] = cal.date.dt.strftime('%G-S%V'); cal['annee'] = cal.date.dt.year
cal['jour_sans_pret'] = cal.prets.eq(0)
cal['date'] = cal.date.dt.strftime('%Y-%m-%d')
cal.to_csv(OUT + 'prets_jour.csv', index=False)
sem = cal.groupby(['jour_semaine', 'jour_ar']).agg(prets=('prets', 'sum'), jours=('prets', 'size'), jours_avec_pret=('jour_sans_pret', lambda s: (~s).sum())).reset_index()
sem['moyenne_par_jour_avec_pret'] = (sem.prets / sem.jours_avec_pret).round(2)
sem['ordre'] = sem.jour_semaine.map({j: i for i, j in enumerate(['samedi', 'dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi'])})
sem.sort_values('ordre').to_csv(OUT + 'prets_jour_semaine.csv', index=False)

d = pd.read_csv(DATA + 'durees.csv')
d['tranche'] = pd.cut(d.jours, [-1, 7, 14, 30, 60, 90, 999], labels=['0–7 j', '8–14 j', '15–30 j', '31–60 j', '61–90 j', '91 j ou plus'])
d.to_csv(OUT + 'durees.csv', index=False)
r = np.repeat(d.jours, d.prets)
tr = d.groupby('tranche', observed=True).prets.sum().reset_index(); tr['part'] = (tr.prets / tr.prets.sum()).round(4)
tr.to_csv(OUT + 'durees_tranches.csv', index=False)

# ---------------------------------------------------------------- chiffres clés
annees = m.groupby('annee').prets.sum()
k = [
    ('exemplaires', 'نسخة', len(p)), ('titres', 'عنوان', p[p.title != ''].titre_norm.nunique()),
    ('auteurs', 'مؤلف', p.loc[p.author != '', 'auteur_reference'].nunique()), ('categories', 'قسم', p.categorie_ar.nunique()),
    ('part_arabe', 'نسبة الكتب العربية', round((p.langue == 'ar').mean(), 3)),
    ('prets_total_categories', 'إعارة (حسب الأقسام)', int(cat.prets.sum())), ('prets_total_mois', 'إعارة (حسب الأشهر)', int(m.prets.sum())),
    ('prets_total_jours', 'إعارة (حسب الأيام)', int(j.prets.sum())), ('prets_par_livre', 'إعارة لكل كتاب', round(moy, 2)),
    ('prets_mois_2024', 'متوسط الإعارات الشهري 2024', round(annees['2024'] / 12, 1)), ('prets_mois_2025', 'متوسط الإعارات الشهري 2025', round(annees['2025'] / 12, 1)),
    ('prets_mois_2026', 'متوسط الإعارات الشهري 2026', round(annees['2026'] / MOIS_2026, 1)),
    ('duree_mediane_jours', 'المدة الوسيطة للإعارة (يوم)', float(np.median(r))), ('part_plus_30_jours', 'إعارات تتجاوز 30 يوما', round((r > 30).mean(), 3)),
    ('titres_3_exemplaires_plus', 'عنوان بثلاث نسخ أو أكثر', int((ok.groupby(['titre_norm', 'volume', 'categorie_ar']).size() >= 3).sum())),
    ('series_incompletes', 'سلسلة ناقصة', int((~se.complete).sum())), ('fiches_a_verifier', 'بطاقة تحتاج مراجعة', int(p.a_verifier.sum())),
    ('date_donnees', 'تاريخ البيانات', '2026-10-17'),
]
pd.DataFrame(k, columns=['indicateur', 'libelle_ar', 'valeur']).to_csv(OUT + 'chiffres_cles.csv', index=False)
print(pd.DataFrame(k).to_string())
print(u[['categorie_fr', 'livres', 'prets', 'prets_par_livre', 'quadrant', 'ecart_points']].to_string())
print(len(se), 'séries', (~se.complete).sum(), 'incomplètes')
