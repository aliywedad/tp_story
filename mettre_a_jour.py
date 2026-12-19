"""Mise à jour du tableau de bord en une commande (voir LISEZMOI.md).

    python3 mettre_a_jour.py

1. relance prep.py sur data/ -> dashboard_data/
2. recopie dashboard_data/*.csv dans dashboard/data/ (le site lit ces fichiers à chaque ouverture)
3. régénère tables_dashboard.xlsx (si openpyxl est installé), pour qui utilise le tableur
Aucune ligne de code du tableau de bord n'est à modifier.
"""
import glob, os, shutil, subprocess, sys

ICI = os.path.dirname(os.path.abspath(__file__))
os.chdir(ICI)

if not os.path.exists('data/books.csv'):
    sys.exit('data/books.csv introuvable : placez le nouveau books.csv dans le dossier data/')

print('1/3  prep.py ...')
r = subprocess.run([sys.executable, 'prep.py', 'data', 'dashboard_data'], capture_output=True, text=True)
if r.returncode != 0:
    print(r.stdout[-2000:], r.stderr[-4000:])
    sys.exit('prep.py a échoué : rien n\'a été recopié, le tableau de bord garde les anciennes données.')

print('2/3  copie vers dashboard/data ...')
os.makedirs('dashboard/data', exist_ok=True)
fichiers = sorted(glob.glob('dashboard_data/*.csv'))
for f in fichiers:
    shutil.copy(f, 'dashboard/data/')
print(f'     {len(fichiers)} tables copiées')

print('3/3  tables_dashboard.xlsx ...')
try:
    import pandas as pd
    with pd.ExcelWriter('tables_dashboard.xlsx') as xl:
        for f in fichiers:
            nom = os.path.basename(f)[:-4]
            # tout en texte d'abord pour garder les cotes intactes (840.10 ne doit pas devenir 840.1)
            t = pd.read_csv(f, dtype=str, keep_default_na=False)
            for c in t.columns:
                if c in ('id_unique', 'book_id', 'numero', 'cotes', 'volume', 'volumes_presents', 'volumes_manquants', 'semaine', 'mois', 'date'):
                    continue
                essai = pd.to_numeric(t[c], errors='coerce')
                if essai.notna().sum() == (t[c] != '').sum() and (t[c] != '').any():
                    t[c] = essai
            t.to_excel(xl, sheet_name=nom[:31], index=False)
    print('     ok')
except ImportError:
    print('     ignoré (openpyxl absent) : le site n\'en a pas besoin')

cc = {l.split(',')[0]: l.strip().split(',')[-1] for l in open('dashboard_data/chiffres_cles.csv', encoding='utf-8')}
print(f"\nTerminé : {cc.get('exemplaires')} exemplaires, {cc.get('fiches_a_verifier')} fiches à vérifier, données du {cc.get('date_donnees')}.")
print('Rechargez la page du tableau de bord (ou publiez le dossier dashboard/).')
