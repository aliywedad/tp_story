<div dir="rtl" lang="ar">

# لوحة متابعة مكتبة اقرأ معي · دليل التحديث

اللوحة موقع بسيط في المجلد `dashboard/`. يقرأ في كل مرة يُفتح فيها الجداول الموجودة في `dashboard/data/`. لتحديثها لا نغيّر أي سطر من البرمجة: نغيّر ملف الفهرس فقط ثم نشغّل أمرا واحدا.

## ما تحتاجه (مرة واحدة)

1. حاسوب عليه **Python 3** ومكتبة **pandas** (`pip install pandas openpyxl`).
2. هذا المجلد كاملا (`TP6`) كما هو.

## تحديث اللوحة بعد تعديل الفهرس

1. صدّر الفهرس الجديد من جدول المتطوعين بصيغة **CSV (UTF-8)**، باسم **`books.csv`**، وبالأعمدة نفسها: `book_id, category, author, title`.
   **تنبيه مهم:** لا تفتح `books.csv` في Excel ثم تحفظه: Excel يحوّل رقم التصنيف `840.10` إلى `840.1` فتضيع الأرقام. إذا كان لا بد من ذلك، استورد العمود `book_id` بصيغة «نص».
2. احذف الملف القديم `data/books.csv` ثم ضع الملف الجديد مكانه (في المجلد `data/`). لا تغيّر الملفات الأخرى في `data/`.
3. افتح نافذة الأوامر (Terminal) داخل المجلد `TP6` واكتب:
   ```
   python3 mettre_a_jour.py
   ```
   يجب أن تظهر في النهاية رسالة «Terminé» مع عدد النسخ وعدد البطاقات التي تحتاج مراجعة.
   إذا ظهرت رسالة خطأ فلن يتغير شيء في اللوحة (تبقى البيانات القديمة): أرسل الرسالة لمن يتابع اللوحة.
4. لمعاينة اللوحة على الحاسوب: اكتب `python3 -m http.server 8000 --directory dashboard` ثم افتح المتصفح على `http://localhost:8000`.
   (لا تفتح `index.html` بالنقر المزدوج: المتصفح يمنع قراءة البيانات بهذه الطريقة.)
5. لنشر التحديث على الإنترنت: ارفع محتوى المجلد `dashboard/` (وخاصة `dashboard/data/`) إلى المستودع على GitHub، فتُحدَّث صفحة GitHub Pages خلال دقائق. افتح الرابط في نافذة خاصة للتأكد.

## ما الذي يتغير تلقائيا؟

كل الأرقام وكل العناوين (مثل «الروايات 25,4% من الرصيد…») تُحسب من الجداول؛ تتغير وحدها بعد التحديث.
ملفات الإعارات (`prets-mois.csv`، `prets-jour.csv`، `durees.csv`، `categories.csv`) تُحدَّث بالطريقة نفسها: يوضع الملف الجديد في `data/` ثم يُشغَّل `mettre_a_jour.py`. إذا تغير تاريخ آخر البيانات، يُعدَّل أيضا في `prep.py` (السطر `('date_donnees', …)` و`MOIS_2026`).

</div>

---

# Tableau de bord de la bibliothèque Iqraa Ma3i · Mode d'emploi de la mise à jour

Le tableau de bord est un site statique dans `dashboard/`. À chaque ouverture, il lit les tables de `dashboard/data/`. Pour le mettre à jour, **on ne modifie aucune ligne de code** : on remplace le catalogue et on lance une commande.

## Prérequis (une fois)

1. Un ordinateur avec **Python 3** et **pandas** (`pip install pandas openpyxl`).
2. Ce dossier `TP6` complet, tel quel.

## Mettre à jour après une modification du catalogue

1. Exportez le nouveau catalogue depuis le tableur des bénévoles en **CSV (UTF-8)**, nommé **`books.csv`**, avec les mêmes colonnes : `book_id, category, author, title`.
   **Attention :** n'ouvrez pas `books.csv` dans Excel pour l'enregistrer : la cote `840.10` deviendrait `840.1` (376 cotes seraient écrasées). Si c'est inévitable, importez la colonne `book_id` en type « Texte ».
2. Supprimez l'ancien `data/books.csv` et déposez le nouveau à sa place, dans `data/`. Ne touchez pas aux autres fichiers de `data/`.
3. Ouvrez un terminal dans le dossier `TP6` et tapez :
   ```
   python3 mettre_a_jour.py
   ```
   Le script relance `prep.py`, recopie les 17 tables de `dashboard_data/` vers `dashboard/data/`, régénère `tables_dashboard.xlsx`, et se termine par « Terminé » avec le nombre d'exemplaires et de fiches à vérifier.
   En cas d'erreur, rien n'est recopié : le tableau de bord garde les anciennes données.
4. Pour voir le tableau de bord en local : `python3 -m http.server 8000 --directory dashboard`, puis `http://localhost:8000`.
   (Ne pas double-cliquer sur `index.html` : en `file://`, le navigateur bloque la lecture des CSV.)
5. Pour publier : poussez le contenu de `dashboard/` (au minimum `dashboard/data/`) sur le dépôt GitHub ; GitHub Pages se met à jour en quelques minutes. Vérifiez le lien en fenêtre privée.

## Ce qui suit tout seul

Tous les chiffres et tous les titres-phrases sont calculés à partir des tables : ils changent avec les données.
Les fichiers de prêts (`prets-mois.csv`, `prets-jour.csv`, `durees.csv`, `categories.csv`) se mettent à jour de la même façon. Si la date de fin des données change, il faut aussi la changer dans `prep.py` (ligne `('date_donnees', …)` et `MOIS_2026`) : c'est la seule valeur écrite en dur, et elle est dans `prep.py`, pas dans le tableau de bord.

**Test effectué :** 200 lignes supprimées au hasard dans une copie de `books.csv`, puis `python3 mettre_a_jour.py` : 3 847 exemplaires, 137 fiches à vérifier, toutes les pages s'affichent, sans retouche du code.

## Contenu du dossier

| Chemin | Rôle |
|---|---|
| `data/` | fichiers bruts de la bibliothèque (seul `books.csv` change d'habitude) |
| `prep.py` | nettoyage sûr + calcul des 17 tables |
| `mettre_a_jour.py` | la mise à jour en une commande |
| `dashboard_data/` | les 17 tables produites par `prep.py` |
| `dashboard/` | le site : `index.html`, `app.js`, `normaliser.js`, `style.css`, `lib/` (D3, React, htm), `fonts/`, `img/`, `data/` |
| `tables_dashboard.xlsx` | les mêmes tables, un onglet par table |
| `tests/` | test de la normalisation de la recherche (`node tests/test_normaliser.cjs`) |

Données : bibliothèque Iqraa Ma3i, Nouakchott, CC BY 4.0. Tableau de bord : Aliyine Sidahmed Wedad (22086), DEML 2026–2027.
