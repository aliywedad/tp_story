# Journal d'usage de l'IA · TP 6

Outil utilisé : Claude (Claude Code, modèle Claude Opus 5.5), dans VS Code.

| # | La demande | Ce que j'ai gardé | Ce que j'ai corrigé ou vérifié moi-même |
|---|---|---|---|
| 1 | « Lis le guide PDF et fais le TP » (lecture du guide, du notebook et de `prep.py`, choix du chemin B) | Le plan : chemin B avec les bibliothèques locales du kit du TD 3 (D3 7.9, React 18.3) et `htm` à la place de JSX, pour éviter toute compilation | *À compléter :* vérifier que le choix du chemin B convient pour la mise à jour par la bibliothèque |
| 2 | Calcul des 10 constats dans le notebook | Les formules calculées sur les tables (aucun chiffre tapé à la main) ; les 15 vérifications passent | Relire chaque phrase-constat et la comparer aux tables |
| 3 | Réécriture de `normaliser()` en JavaScript | La fonction et le test `tests/test_normaliser.cjs` qui la compare à Python sur 6 246 titres et auteurs (0 écart) | Le cas `[^\w\s]` de Python est traduit par `[^\p{L}\p{N}_\s]` en JavaScript : contrôlé par le test |
| 4 | Construction des 7 pages (`app.js`, `style.css`) | La structure : un état unique dans `App`, titres-phrases calculés, charte Iqraa Ma3i | Corrections après captures d'écran : étiquettes qui se chevauchaient (barres et matrice), libellés d'axe mal ancrés en RTL, accord du duel en arabe (« قسمان صغيران ») |
| 5 | Sens bidi des nombres (séparateur de milliers) | Chaque nombre est isolé (LRI…PDI), séparateur espace insécable | Vérifié par mesure de la position des chiffres dans le navigateur : « 1 029 » s'affiche dans le bon ordre |
| 6 | Explication des trois totaux de prêts | Formulation prudente (« على الأرجح ») : prêts non rattachés à une catégorie ; prêts sans retour enregistré | *À compléter :* confirmer ou corriger l'explication avec la responsable de la bibliothèque |
| 7 | `mettre_a_jour.py` et `LISEZMOI.md` | Le script en une commande et le mode d'emploi en arabe et en français | Test : 200 lignes supprimées de `books.csv`, puis mise à jour sans retouche (3 847 exemplaires, 137 fiches) |

**Ce que l'IA n'a pas fait :** la maquette papier et sa validation, le test croisé avec un autre binôme, le test avec une personne extérieure qui lit l'arabe, la publication sur GitHub Pages. Ces étapes restent à faire, et leurs résultats sont à noter dans la partie 5 du notebook.
