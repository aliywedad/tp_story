"""Produit les cas de test de normaliser() : chaque titre et chaque auteur de books.csv, avec le résultat Python.
Usage (depuis le dossier TP6) : python3 tests/cas_normaliser.py > tests/cas_normaliser.json"""
import json, re, unicodedata, sys
import pandas as pd

# même fonction que prep.py (copiée pour ne pas exécuter prep.py à l'import)
TASHKIL = re.compile(r'[\u0610-\u061A\u064B-\u065F\u0670\u0640]')
def normaliser(texte):
    s = unicodedata.normalize('NFKC', str(texte))
    s = TASHKIL.sub('', s)
    s = re.sub('[أإآٱ]', 'ا', s)
    s = s.replace('ى', 'ي').replace('ة', 'ه').replace('ؤ', 'و').replace('ئ', 'ي')
    s = re.sub(r'[^\w\s]', ' ', s)
    return re.sub(r'\s+', ' ', s).strip().lower()

b = pd.read_csv('data/books.csv', dtype=str, keep_default_na=False)
textes = sorted(set(b.title) | set(b.author) | {'أجاثا كريستى', 'الأَيَّامُ', 'Le Petit Prince, tome 2', 'ٱلْقُرْآن', 'مؤلَّف (ج.3)'})
json.dump([[t, normaliser(t)] for t in textes], sys.stdout, ensure_ascii=False)
