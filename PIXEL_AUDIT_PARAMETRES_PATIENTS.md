# Audit pixel — « Paramètres › Cabinet » et « Patients »

Deux captures fournies le 2026-12-25 (1365 × 640 px chacune). Analyse instrumentée :
échantillonnage de pixels (Pillow), relevé de géométrie au pixel, ratios de contraste WCAG 2.1
calculés, pas estimés. Aucun code n’a été modifié pour produire ce document.

## 0. Constat préalable : ces captures ne viennent pas de ce dépôt

Avant de « corriger au pixel », il faut savoir *quel* écran on corrige. Les deux captures
montrent une interface qui n’existe dans aucune version de ce dépôt (`origin/main` = `026cf61`,
branche courante = `7525c99`).

| Chaîne visible sur la capture | Occurrences dans `app/`, `components/`, `lib/` |
| --- | --- |
| « Nouveau patient » | **0** (le dépôt écrit « Ajouter le patient ») |
| « Rafraîchir » | **0** |
| « Page 1/2 », « sur cette page » | **0** |
| « Senior » (mention violette) | **0** |
| « Identité du cabinet » | **0** |
| « Général », « Impression », « Sécurité » (onglets Paramètres) | **0** — le dépôt a `Cabinet`, `Salles de consultation`, `Ordonnances`, `À propos` |
| Jetons teal `#06838f`, `#0aa3ae`, `#6ab5bc` | **0** — le dépôt est marine `#232c44` + citron `#aae009` |
| Cartes d’indicateurs (TOTAL / ACTIFS / MINEURS / INACTIFS) | **0** — le dépôt n’a pas cet en-tête |

Trois hypothèses possibles, et une seule est vérifiable ici :

1. ces captures viennent d’une **autre version du produit** (hors dépôt) ;
2. elles viennent d’un **maquettage** produit ailleurs ;
3. le dépôt a divergé ailleurs qu’ici (aucune branche distante ne le montre : `gh api …/branches`
   ne renvoie que `main`, `arena/ee382810-smartclinic`, `arena/38fdcc3d-smartclinic`).

**Conséquence :** aucun des défauts ci-dessous ne peut être corrigé « dans le dépôt » sans avoir
d’abord décidé si l’on **adopte ce langage visuel** (teal, 4 teintes de gris, cartes d’indicateurs,
onglets à soulignement) ou si l’on garde le système navy/citron documenté dans `DESIGN.md`.
Le reste de ce document est donc une analyse du **langage des captures**, utilisable dans les deux
cas : soit comme cahier des charges d’un portage, soit comme liste de pièges à ne pas reproduire.

## 1. Méthode et hypothèses

- Images : 1365 × 640, mode RGB, captures d’écran desktop sans chrome de navigateur.
- Hypothèse de lecture : **1 px image = 1 px CSS** (fenêtre 1366 px, facteur d’appareil 1×). Toutes
  les mesures de géométrie sont à ± 1 px (anticrénelage des bords).
- Couleurs : mode d’histogramme par zone (la couleur dominante d’une zone de remplissage est
  retenue, pas la couleur d’un pixel isolé, pour éviter l’anticrénelage).
- Contrastes : formule WCAG 2.1 relative-luminance. Seuils : 4,5:1 texte normal, 3:1 grand texte
  (≥ 18,66 px gras ou ≥ 24 px) et **3:1 pour les frontières de composant** (1.4.11).

## 2. Palette réellement mesurée

| Hex | Rôle constaté | Où |
| --- | --- | --- |
| `#06838f` | teal profond — **action principale**, nombres, libellés, pagination | « Nouveau patient », « 12 », « TOTAL », pastille de page |
| `#0aa3ae` | teal clair — **état actif de la navigation** | icône active du rail |
| `#6ab5bc` | teal pâle — **même rôle d’action principale**, autre écran | « Enregistrer » (Paramètres) |
| `#10253b` | marine du rail | fond du rail (mesure : 3,7 % `#10253b`, 3,5 % `#0f2338`… dégradé) |
| `#f3f6f7` | fond de page | coins |
| `#ffffff` / `#f9fafb` / `#edf1f4` / `#fbfcfd` | quatre gris de surface | cartes, en-tête de tableau, barre de pagination |
| `#dbe3e9` | frontière | champs, boutons secondaires, onglet actif, séparateur d’en-tête |
| `#ecf1f4` | séparateur de ligne — **deuxième gris de séparation** | entre les lignes du tableau |
| `#63808f` / `#667a87` / `#94a2ab` / `#9eb0b9` | quatre gris d’encre | onglets inactifs, texte secondaire, icônes, nombre « 1 » |
| `#e6f5ee` / `#8fcbae` / `#1b8e63` | pastille « Actif » (fond / anneau / encre) | colonne Statut |
| `#fcf2df` / `#c59e67` / `#a66a16` | carte « Mineurs » (fond / anneau / encre) | indicateurs |
| `#9e87d2` | **violet** — hors palette | mention « Senior » ligne 3 |

Trois teals pour un seul rôle (« l’action principale »), quatre gris d’encre, quatre gris de
surface, deux gris de séparation et une teinte violette isolée : c’est exactement le défaut de
« couleur sur mesure » que le dépôt a supprimé en P0/P1 (un seul rouge, une seule marine, un seul
anneau `#dbe2ec`).

## 3. Contrastes mesurés

| Texte / fond | Ratio | Verdict |
| --- | --- | --- |
| blanc sur `#06838f` (action principale) | **4,52:1** | passe AA — **marge nulle** (0,02) ; l’anticrénelage passe dessous |
| blanc sur `#6ab5bc` (« Enregistrer », état « À jour ») | **2,35:1** | **échoue** — la moitié de la lisibilité du même rôle |
| `#63808f` sur blanc (onglets inactifs, 13 px) | **4,19:1** | **échoue** AA |
| `#63808f` sur `#f3f6f7` (sous-titre de page) | **3,86:1** | **échoue** AA |
| `#9eb0b9` sur blanc (nombre « 1 », inactifs) | **2,24:1** | **échoue** même le seuil grand texte (3:1) |
| `#a66a16` sur `#fcf2df` (libellé « Mineurs », 11 px) | **4,03:1** | **échoue** AA |
| `#1b8e63` sur `#e6f5ee` (pastille « Actif », 12 px) | **3,66:1** | **échoue** AA |
| `#9e87d2` sur blanc (« Senior ») | **3,07:1** | **échoue** AA + teinte hors palette |
| `#667a87` sur blanc (bouton secondaire) | 4,47:1 | passe de 0,03 — marge nulle |
| `#dbe3e9` sur blanc (frontière de champ) | **1,30:1** | **échoue** 1.4.11 (3:1 attendu pour une frontière de contrôle) |
| `#ecf1f4` sur blanc (séparateur de ligne) | 1,14:1 | décoratif — acceptable, mais **incohérent** avec le séparateur d’en-tête à 1,30 |

Sept échecs de contraste sur un seul écran. Deux causes distinctes : des encres trop claires pour
leur taille (`#9eb0b9`, `#63808f`) et des fonds colorés qui « mangent » le texte (`#fcf2df`,
`#e6f5ee`, `#6ab5bc`).

## 4. Géométrie mesurée

| Élément | Mesure | Commentaire |
| --- | --- | --- |
| Cartes d’indicateurs | 4 × **297 × 87 px**, gouttière **18 px** | largeurs égales, gouttière hors échelle (16 ou 20 attendus) |
| Rayon des cartes | **≈ 10 px** | cohérent |
| Rayon de l’action principale | **≈ 7–8 px** | pas une pastille : langage « rectangle arrondi » |
| Rayon de la pastille de pagination | **≈ 4–6 px** | troisième rayon |
| Action principale | **135 × 34 px** | sous la cible de 40 px du dépôt |
| Bouton secondaire « Rafraîchir » | 100 × 34 px | même rangée, même hauteur |
| Champ de recherche | **296 × 38 px** | **4 px plus haut que les boutons de sa propre rangée** |
| Trou entre recherche et actions | **675 px** (413 → 1088) | la barre d’outils est en `justify-between` avec un champ à largeur fixe |
| Onglet « Tous 12 » | hauteur ≈ 32 px | langage « pastille », alors que Paramètres utilise « onglet à soulignement » |
| En-tête de tableau | ≈ 38 px, fond `#f9fafb`, séparateur `#dbe3e9` | |
| Lignes de tableau | **56–57 px**, séparateur `#ecf1f4` | deux poids de séparation dans le même tableau |
| Pagination | tuile active 30 × 30, barre `#f9fafb` + puces `#edf1f4` | |
| Champs (Paramètres) | **39–40 px** de bord à bord | correct pour le clavier |
| Rythme vertical (Paramètres) | 36 / 55 / 55 px entre champs | l’écart varie de 19 px selon la présence d’une aide |
| Pied de page (Paramètres) | barre de 538 à 640, boutons de 34 px à 562 | le champ « E-mail » est **coupé à 520** par la zone défilante, sans dégradé |

## 5. Défauts, par priorité

### P0 — un rôle, trois couleurs

`#06838f` (Patients), `#6ab5bc` (Paramètres), `#0aa3ae` (navigation) disent tous « actif /
principal ». Un utilisateur ne peut pas apprendre la couleur. **Correction :** un seul jeton
`--color-primary: #06838f` ; l’état actif de navigation prend `primary` + `primary-soft` (`#e6f5f6`),
jamais une troisième teinte ; l’action indisponible prend un **gris neutre avec encre foncée**
(`bg-[#eef1f4] text-[#6b7883]`), pas un teal pâle — c’est la règle déjà écrite dans `DESIGN.md`
(« `PILL_PRIMARY_OFF` : gris neutre, jamais un gris qui a l’air cliquable »).

### P0 — le bouton « Enregistrer » est illisible dans son état normal d’usage

L’écran affiche « ✓ À jour » et un bouton teal pâle : c’est l’état « rien à enregistrer », donc
**désactivé**, à 2,35:1. Un bouton désactivé doit se lire comme tel : fond neutre, encre
`#6b7883`, `cursor-not-allowed`, et **jamais** un remplissage de la couleur d’action.

### P0 — la carte « MINEURS » en ambre contredit l’onglet « Tous 12 »

La carte a un fond ambre **et** un anneau ambre **et** un nombre ambre : trois signaux pour un sens
qui n’est pas explicite. L’onglet dit « Tous 12 », le tableau affiche 12 dossiers : rien n’est
filtré. Soit les cartes sont des **filtres** (alors l’onglet doit suivre l’état, et la carte active
doit porter `aria-pressed`), soit elles sont des **indicateurs** (alors aucune ne doit être mise en
avant, et l’ambre doit signaler un seuil, pas une catégorie). **Correction :** choisir ; dans les
deux cas, un seul signal supplémentaire (un anneau `ring-1 ring-[#c59e67]`), pas trois.

### P0 — 675 px de vide dans la barre d’outils des patients

Recherche 296 px à gauche, actions à droite, **675 px** entre les deux sur une fenêtre de 1365.
**Correction :** `flex flex-wrap items-center gap-[8px]` avec `search` en `min-w-[220px] flex-1` et
les actions en `shrink-0` ; à partir de `md`, une seule rangée, champ élastique.

### P1 — un champ coupé sous un pied de page collant

Dans Paramètres, la zone défilante s’arrête à 538 px et le champ « E-mail » est tranché à 520 sans
dégradé ni ombre : on lit un bug, pas un défilement. **Correction :** `pb-[16px]` sur le conteneur
défilant, `scroll-padding-bottom` équivalent, et une ombre directionnelle sur le pied
(`shadow-[0_-1px_0_#dbe3e9]` + `bg-white`) — exactement le motif déjà employé par l’agenda du dépôt
(`shadow-[inset_0_-14px_14px_-14px_rgba(16,24,40,0.14)]`).

### P1 — quatre rayons et trois hauteurs de contrôle

Rayons mesurés : champ 8, action 7–8, carte 10, tuile 4–6. Hauteurs : champ 38, action 34, onglet
32, tuile 30. **Correction :** une échelle unique (champ 8 · tuile 7 · carte 10 · surface 12 ·
panneau 14 · pastille pleine) et **une seule hauteur d’action** (`min-h-[40px]`), la tuile de
pagination gardant 32 px avec `compact-touch` documenté.

### P1 — deux langages d’onglets

« Paramètres » : onglets à soulignement dans une barre. « Patients » : une pastille bordée avec un
compteur. **Correction :** un seul composant ; le compteur devient un `Badge` **dans** l’onglet, la
forme reste celle du système (`PILL_SEGMENT` + `_ON`/`_OFF`).

### P1 — l’information de pagination est dite trois fois

« Page 1/2 » (carte Total), « 10 résultats » (pied), « 1–10 / 10 » (pagination). **Correction :**
une seule formulation, au même endroit : `Pagination` porte « 10 résultats · 1–10 sur 12 » et les
cartes ne parlent plus de page.

### P1 — la mention « Senior » en violet

`#9e87d2` n’existe nulle part ailleurs : ni dans la palette, ni dans les statuts. Elle est de plus
à 3,07:1. **Correction :** la supprimer (l’âge est déjà lisible : « 71 ans ») ou la traiter comme
les autres états, avec un jeton et un libellé accessible.

### P2 — encre d’en-tête de tableau et alignements

« STATUT » commence à x = 563, les pastilles à x = 566 : 3 px de décalage dû à des paddings de
cellule différents. « PATIENT » est aligné sur l’avatar (x = 120) mais son chevron de tri flotte à
droite du libellé. **Correction :** une seule règle de `padding-inline` par colonne, chevron dans
un `inline-flex gap-[4px]`, et `aria-sort` sur la colonne active.

### P2 — sous-titres de cartes à 11 px

« Page 1/2 », « sur cette page », « < 18 ans », « 1 arch. · 0 déc. » : 11 px à 2,24–3,86:1. À
cette taille, il faut **6,6:1** pour être confortable. **Correction :** 12 px minimum et
`text-[#5c6874]` (6,2:1 sur blanc, 5,7:1 sur `#f3f6f7`).

## 6. Ce que le système du dépôt impose déjà

| Règle de `DESIGN.md` | État dans les captures |
| --- | --- |
| Une seule action principale par écran, taille 40/48 | une par écran ✔, mais **34 px** ✘ |
| Une seule couleur par rôle (un rouge, une marine) | **trois teals** ✘ |
| Gris de désactivation neutre, encre foncée | teal pâle à 2,35:1 ✘ |
| Échelle de rayons fermée (8/7/10/12/14/plein) | 4 rayons en vrac ✘ |
| Cible tactile ≥ 40 px (44 au tactile) | 30–34 px sur 4 contrôles ✘ |
| La couleur ne porte jamais seule l’information | carte « Mineurs » à trois signaux ✘ |
| Un seul langage de bouton / d’onglet | deux langages d’onglets ✘ |

Autrement dit : les captures sont **en avance sur la densité** (cartes d’indicateurs, tableau à
5 colonnes, pied collant) et **en retard sur la discipline** (couleurs, rayons, cibles).

## 7. Décision à prendre avant toute ligne de code

1. **Portage** — adopter ce langage dans le dépôt : nouveaux jetons (teal `#06838f`, `#e6f5f6`,
   ambre `#fcf2df`/`#a66a16`, vert `#e6f5ee`/`#1b8e63`), cartes d’indicateurs, tableau à
   5 colonnes, pied collant, onglets à soulignement. Cela **remplace** l’identité navy/citron
   décrite dans `DESIGN.md` et validée sur cinq commits.
2. **Discipline seule** — garder navy/citron et n’emporter des captures que ce qui manque
   réellement : cartes d’indicateurs, pied collant, colonne « naissance » — en appliquant les
   règles du §6 (contrastes, rayons, cibles).
3. **Analyse seule** — ce document suffit, aucune modification de code.

## 8. Reproduire les mesures

```
pip install --break-system-packages pillow
python3 - <<'PY'
from PIL import Image
from collections import Counter
im = Image.open('/tmp/arena-coding-uploads/image-8.png').convert('RGB')
print(Counter(im.crop((736,96,1028,178)).getdata()).most_common(3))   # carte Mineurs
print(Counter(im.crop((1200,255,1327,283)).getdata()).most_common(2)) # action principale
PY
```

Les ratios de contraste se recalculent avec la formule WCAG 2.1 ; les valeurs du §3 ont été
produites ainsi, pas estimées à l’œil.
