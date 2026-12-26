# Audit UI/UX, design system, couleurs, composants partagés, tactile et responsive

**Périmètre** : `app/`, `components/`, `lib/`, `app/globals.css`, `DESIGN.md`, `captures/`.
**Méthode** : lecture du code + mesures automatisées (greps quantifiés, calcul WCAG des contrastes, recensement des primitives) + revue visuelle des captures 1366×768 existantes.
**Base** : commit `026cf61` (branche `arena/9242ddcb-smartclinic`).
**Aucune modification applicative n'a été faite** : ce document est une analyse, il n'est pas commité.

---

## 0. Verdict en une page

| Axe | Note | Constat en une phrase |
| --- | --- | --- |
| Direction artistique | **A−** | Langage visuel cohérent, calme, crédible médicalement (marine/blanc/gris + accent citron), typographie SF Pro maîtrisée, cibles visuelles justes. |
| Jetons de design (tokens) | **B+** | Le socle `@theme` est bon et documenté, mais **il n'est pas la source de vérité** : 1 640 couleurs hexadécimales en dur dans 96 fichiers. |
| Cohérence des composants partagés | **C** | `Modal`, `Field`, `Pagination`, `Toasts` sont solides ; en revanche **il n'existe pas de bouton clinique ni d'en-tête de section partagés** → 38 fichiers dupliquent la pastille marine avec 5 variantes. |
| Accessibilité (contraste/clavier) | **B** | 834 `focus-visible`, 289 `aria-label`, `role=status` sur les toasts, piège de focus maison : sérieux. Deux échecs de contraste réels et un piège de focus incomplet. |
| Tactile | **B−** | Excellent pattern `@media (pointer: coarse) { min-height: 44px }` + `clinical-touch`… mais seuls **74 %** des boutons y optent, et la règle ne couvre pas les pointeurs hybrides. |
| Responsive | **C+** | Tablette paysage (1024–1279 px) est le trou noir : les vues cliniques à deux colonnes ne s'activent qu'à `xl:`. |
| Performance perçue | **C** | 481 kB de route / 584 kB First Load, aucun `next/dynamic` : les fenêtres Consultation (1 310 lignes) et Traitement chronique (1 281 lignes) sont dans le bundle initial. |
| Dette « morte » | **D** | `components/Filters.tsx` : **35 filtres SVG, 26,7 KB, montés sur toutes les pages, zéro référence**. |

**Ce qui est excellent et qu'il ne faut pas casser** : la discipline typographique des tailles de jeton (`text-meta` 649, `text-label` 463, `text-body` 71 usages), la convention `clinical-touch` + `@media (pointer: coarse)`, le contrat clavier de `Modal` (Échap, focus restitué, garde de brouillon), la règle « la couleur ne porte jamais seule l'information », et les contrastes des statuts métier (mesurés AA ci-dessous).

---

## 1. Couleurs

### 1.1 Ce que déclarent les jetons (`app/globals.css`)

Palette sémantique complète : `--color-navy #232c44`, `--color-window #edeff3`, `--color-lime #aae009` / `--color-lime-ink #042900`, `--color-ink-soft #59626e`, `--color-input #75808f`, `--color-destructive #9b1c1c`, et **sept jetons de statut** (`neutral / info / warning / danger / success` avec leur encre). C'est un travail de qualité, rare dans un prototype.

### 1.2 La réalité du terrain : 1 640 hex en dur dans 96 fichiers

| Hex en dur | Occurrences | Rôle réel | Jeton existant ? |
| --- | --- | --- | --- |
| `#f7f9fb` | 116 | surface secondaire | ❌ pas de jeton |
| `#f1f4f8` | 108 | contrôle secondaire / survol | `--color-secondary` (**existe**) |
| `#e4e9f0` | 104 | filet de carte | ❌ pas de jeton |
| `#9b1c1c` | 78 | destructif | `--color-destructive` (**existe**) |
| `#eef2f7` | 76 | survol doux | `--color-accent` (**existe**) |
| `#eef1f5` | 66 | filet interne | ❌ pas de jeton |
| `#050515` | 55 | titre quasi-noir | ❌ (`--color-foreground #232c44`) |
| `#5c626b` | 54 | texte secondaire | `--color-muted-foreground #5c6571` (variante **non alignée**) |
| `#0b1020` | 44 | texte fort / voile | ❌ |
| `#344054` | 42 | texte fort | ❌ |
| `#75808f` | 34 (toutes en bordure) | bordure de champ | `--color-input` (**existe**) |

**Trois problèmes distincts, à ne pas mélanger** :

1. **Jetons existants non utilisés** (`#f1f4f8`, `#eef2f7`, `#9b1c1c`, `#75808f`) : simple remplacement mécanique, risque nul, gain immédiat.
2. **Jetons manquants** (`#f7f9fb`, `#e4e9f0`, `#eef1f5`, `#0b1020`, `#344054`, `#050515`) : il faut **créer** les jetons (`--color-surface`, `--color-hairline`, `--color-hairline-soft`, `--color-ink-strong`) avant tout codemod. C'est le vrai chantier.
3. **Quasi-doublons** : `#5c626b` (54) vs `--color-muted-foreground #5c6571` (même rôle, Δ imperceptible) et `#59626e` (`ink-soft`). Trois gris de texte secondaire → un seul.

> Les 6 couleurs les plus fréquentes (≈ 500 occurrences) couvrent un tiers du volume : un codemod sur ~15 motifs traite **≈ 43 %** de la dette couleur pour un effort de quelques heures.

### 1.3 Contrastes mesurés (WCAG 2.1, calcul luminance relative)

Référence : texte normal 4,5:1 · grand texte et frontières de composant 3:1.

| Paire | Ratio | Verdict |
| --- | --- | --- |
| texte courant `#05070f` / blanc | **20,12:1** | AA |
| marine `#232c44` / blanc | **13,86:1** | AA |
| blanc / marine (bouton primaire) | **13,86:1** | AA |
| `#344054` / blanc (42 usages) | **10,46:1** | AA |
| `#042900` / `#aae009` (lime-ink) | **10,11:1** | AA |
| `#1e3d8f` / `#e3ecff` (statut info) | **8,36:1** | AA |
| `#9b1c1c` / blanc · blanc / `#9b1c1c` | **8,15:1** | AA |
| `#3f4652` / `#e6eaf0` (statut neutre) | **7,87:1** | AA |
| `#77480a` / `#fff8eb` (alerte) | **7,32:1** | AA |
| `#9b1c1c` / `#fde2e1` (danger) | **6,65:1** | AA |
| `#77480a` / `#ffe3b0` (pathologie, 17 usages) | **6,21:1** | AA |
| `#59626e` / blanc (ink-soft) | **6,18:1** | AA |
| `#5c626b` / blanc (54 usages) | **6,15:1** | AA |
| `--muted-foreground` / blanc | **5,91:1** | AA |
| `#315610` / `#aae009` (succès) | **5,42:1** | AA |
| `#697586` / blanc (nav inactive, 10 usages) | 4,68:1 | AA (limite) |
| `#697586` / `#f1f4f8` (nav au survol) | 4,24:1 | ⚠️ AA grand texte seulement |
| `#75808f` bordure champ / blanc | **4,01:1** | AA (frontière ≥ 3:1 ✓) |
| `#748196` icône / blanc | 3,95:1 | AA (icône ≥ 3:1 ✓) |
| `#c3cad4` / blanc (7 usages) | 1,65:1 | ✅ conforme **en tant qu'encre `disabled`** — vérification faite après audit : les 7 usages sont `disabled:text-[#c3cad4]` (5) ou un chevron `aria-hidden` (2). Les contrôles désactivés sont exemptés par WCAG 1.4.3 ; cette valeur ne doit simplement jamais servir de texte lisible. |
| **blanc / `#aae009`** | **1,57:1** | ❌ **échec** (à interdire) |
| `#e4e9f0` filet / blanc | 1,22:1 | toléré (séparation décorative, pas une frontière de contrôle) |
| `#eef1f5` filet / blanc | 1,13:1 | toléré (idem) |

**Rectificatif après vérification (P0)** : `#c3cad4` n'est **pas** un défaut — les 7 occurrences sont des états `disabled` ou un chevron décoratif, tous hors du périmètre de contraste WCAG. La seule action est documentaire (cf. `DESIGN.md` : encre réservée aux contrôles désactivés).

**Actions correctives réelles** :
1. Formaliser l'interdiction `bg-lime + text-white` (1,57:1) : aucune occurrence aujourd'hui, mais `--color-lime` existe et l'erreur est facile — règle écrite dans `DESIGN.md`.
2. Cinq rouges pour un rôle → un seul (§1.4).

### 1.4 Rouges d'erreur : cinq rouges pour un seul rôle

`#9b1c1c` 78 · `#7f1d1d` 10 · `#b42318` 5 · `#b4232a` 4 · `#c0392b` 1.

`components/form.ts` (le `FIELD` **partagé**) utilise `aria-[invalid=true]:border-[#c0392b]` — un rouge absent de la palette de `DESIGN.md`, alors que les dialogues utilisent `#b42318` et le destructif `#9b1c1c`. Un champ invalide et un bouton destructif n'ont pas la même couleur : c'est exactement le genre de dérive que la revue visuelle remarque inconsciemment.

**Décision à acter** : `--color-danger-ink #9b1c1c` pour le texte d'erreur et la bordure de champ invalide, `--color-danger-surface #fde2e1` pour le fond. Un seul rouge.

---

## 2. Typographie

### 2.1 Trois échelles cohabitent

| Famille | Occurrences | Verdict |
| --- | --- | --- |
| Jetons maison (`text-meta` 12 / `text-label` 13 / `text-body` 14) | **1 183** | ✅ à généraliser |
| Tailles arbitraires | **113** | ⚠️ dont 35 < 12 px |
| Échelle Tailwind (`xs/sm/base/lg`) | 19 | ⚠️ à réserver aux primitives `ui/*` |

Détail des arbitraires : `text-[16px]` 51 (règle iOS, voir §2.3), `text-[11px]` 21, `text-[17px]` 15 (titres), `text-[15px]` 7, `text-[10px]` 7, `text-[7px]` 3, `text-[18px]` 3, `text-[9px]` 2, `text-[9.5px]` / `text-[10.5px]` / `text-[20px]` / `text-[7.5px]` 1 chacun.

**Corps inférieurs à 12 px (35 occurrences)** : `DESIGN.md` fixe un plancher à 12 px. Exemples fautifs :
- `components/DoctorAvailability.tsx:233` → `text-[7px] font-semibold uppercase` (libellé de disponibilité !)
- `components/Header.tsx:109` → compteur de salle d'attente `text-[9px]`
- `components/Header.tsx:216` → initiales d'avatar `text-[9.5px]`
- `components/NetworkModeSetting.tsx:52` → légende `text-[10px]`

Sur un écran de cabinet à 1 m et sur tablette, 7–10 px est illisible : ce sont des libellés **porteurs de sens** (disponibilité médecin, compteur d'attente), pas des ornements.

### 2.2 Micro-typographie : trois valeurs de tracking seulement

`tracking-[-0.01em]` 151 · `-0.02em` 66 · `-0.004em` 13. Bien plus discipliné que les couleurs — à figer dans deux jetons (`--tracking-tight`, `--tracking-snug`) plutôt qu'en 230 classes arbitraires.

### 2.3 La règle iOS des 16 px est contournée

`DESIGN.md` : « Sur mobile, 16 px pour les champs de saisie évite le zoom automatique ». Or `components/form.ts` → `FIELD` impose **`text-[14px]`**. Les 51 `text-[16px]` sont des **rattrapages au cas par cas** (`className={`${FIELD} clinical-touch text-[16px] sm:text-body`}`). Conséquence : tout nouveau champ qui oublie le rattrapage déclenche un zoom iOS. **Correctif** : `text-[16px] sm:text-body` **dans** `FIELD`.

### 2.4 Titres `<h1>` : cinq variantes pour un rôle

| Variante | Fichiers |
| --- | --- |
| `text-[17px] font-medium … text-[#050616]` | 5 (Finances, Patients, Team, PreConsult, DoctorProfile) |
| `text-[18px] font-semibold … text-[#10192b]` | 2 (Agenda, Salle d'attente) |
| `text-[20px]` | 1 (Dossier patient) |
| `text-[17px] font-semibold text-[#10192b]` | 1 (écran vide) |
| `sr-only` | 1 (Consultation) |

Deux tailles (17 / 18) et deux couleurs de titre (`#050616` / `#10192b`) pour le même niveau hiérarchique, plus un 20 px isolé. `DESIGN.md` annonce 17 px : **c'est le code qui n'est pas aligné**, pas la doc.

---

## 3. Rayons, ombres, profondeur

| Rayon | Occurrences | Commentaire |
| --- | --- | --- |
| `rounded-full` | **423** | pastilles cliniques : c'est l'ADN visuel du produit |
| `rounded-card` (10 px) | 103 | jeton ✅ |
| `rounded-field` (8 px) | 72 | jeton ✅ |
| `rounded-tile` (7 px) | 27 | jeton ✅ |
| `rounded-lg` | 37 | échelle Tailwind (concurrence inutile) |
| `rounded-[9px]` | 24 | arbitraire |
| `rounded-[12px]` | 20 | arbitraire (cartes d'écran) |
| `rounded-[14px]` | 12 | arbitraire (fenêtres, champs) |
| `rounded-[6px]` / `[16px]` / `xl` | 5 / 1 / 7 | arbitraires |

**Incohérence de fond** : `components/form.ts` → `FIELD` = `rounded-[14px]`, alors que `--radius-field: 8px` et que `DESIGN.md` recommande « rayons de carte 9–12 px ». Résultat : les champs de formulaire (14 px) sont **plus arrondis** que les cartes qui les contiennent (9–12 px) — inversion de la hiérarchie visuelle, visible sur la capture Consultation.

**Ombres** : 18 valeurs arbitraires distinctes pour 3 rôles (carte posée, menu flottant, fenêtre modale). À remplacer par `--shadow-card`, `--shadow-popover`, `--shadow-dialog`.

---

## 4. Composants partagés

### 4.1 Ce qui est bien fait

| Primitive | État | Preuve |
| --- | --- | --- |
| `Modal` | ✅ solide | piège de focus, Échap, restitution du focus, fermeture par voile, `draft` (garde de saisie, 27 montages), `containedScroll` (en-tête/pied fixes, corps défilant), `fullScreenMobile`, `sideDrawer` |
| `Field` / `FIELD` / `LABEL` | ✅ bonne intention | libellé persistant, erreur liée, `required` avec astérisque `aria-hidden` |
| `Pagination` | ✅ | `touchFriendly` (28 usages) qui élargit les cibles et autorise le retour à la ligne |
| `Toasts` | ✅ | `role="status"` + `aria-live="polite"` + `aria-atomic`, suspension du délai, migration inter-dialogues |
| `PatientAvatar` / `MemberAvatar` / `PathologyChip` | ✅ | conventions documentées et respectées |

### 4.2 Le trou principal : **aucun bouton partagé**

```
balises <button>  : 224
usages <Button>   : 96   (dont beaucoup en variant="ghost" pour de l'iconographie)
fichiers contenant un pill marin copié-collé : 38
```

Cinq variantes du **même** bouton primaire coexistent, toutes en dur :

```
rounded-full bg-navy px-[14px] py-[8px] … text-white        ×2
rounded-full bg-navy px-[14px] py-[8px] …                  ×2   (sans text-white → hérite)
rounded-full bg-navy px-[14px] py-[8px] … text-[#f5fdff]   ×1
rounded-full bg-navy px-[14px] py-[7px] … text-white       ×2   (padding différent)
```

…auxquelles s'ajoute le `Button` shadcn (`rounded-card` 10 px, `h-9` = **36 px**, `text-sm` 14 px) qui **parle une autre langue** : arrondi différent, taille différente, corps différent. Deux systèmes de boutons cohabitent dans le même écran (cf. capture Consultation : « Modifier le motif » en pill full vs les boutons `Button` ghost).

**Coût** : chaque nouveau bouton est une décision de 10 classes ; les divergences de padding (7 vs 8 px) et d'encre (`#f5fdff` vs `white`) sont invisibles à la relecture mais visibles à l'œil.

### 4.3 Pas d'en-tête de section

Aucun `SectionHeader`/`PageHeader` : chaque écran réimplémente `titre + sous-titre + méta + actions` (cf. §2.4 pour les 5 h1). Les marges d'écran sont heureusement, elles, disciplinées (`px-[15px] pb-[15px]` partout) — c'est le seul invariant réellement tenu.

### 4.4 `Filters.tsx` : 35 filtres SVG morts, sur toutes les pages

```
définitions <filter> dans components/Filters.tsx : 35   (776 lignes, 26,7 KB de source)
références url(#…) dans tout app/ + components/  : 0
```

`AppShell` monte `<Filters />` inconditionnellement : **35 filtres `<feConvolveMatrix>`/`<feComponentTransfer>` sont dans le DOM de chaque écran** pour zéro usage. C'est du poids de parsing et de style, et un piège pour le prochain développeur qui croira qu'un de ces filtres est actif. **Suppression pure.**

### 4.5 Autres traces de dette

- `img` natifs : 7 vs `next/image` : 3 → les photos patients/médecins ne profitent pas de l'optimisation (poids `public/assets/patients` 500 KB, `doctor.jpg` 264 KB).
- `public/data/medicaments-product.json` : **3,2 MB** chargé par `fetch` dans `MedicineCatalog` et `use-medicine-file`. Acceptable en « à la demande », coûteux sur un forfait mobile de cabinet → prévoir un index allégé (nom + dosage + forme) et charger le détail à l'ouverture.
- `next/dynamic` : **0**. Les fenêtres Consultation (1 310 lignes) et Traitement chronique (1 281 lignes) sont dans le bundle de la route `/`.

---

## 5. Tactile

### 5.1 Le bon pattern, insuffisamment appliqué

```css
@media (pointer: coarse) {
  .clinical-touch, .touch-navigation button { min-height: 44px; }
  .header-icon-action { min-width: 44px; }
}
```

C'est la bonne approche (ne pas gonfler les layouts desktop au pointeur fin). Mesures :

| Indicateur | Valeur |
| --- | --- |
| `<button>` avec cible tactile explicite (`clinical-touch` / `min-h-[40px+]` / `header-icon-action`) | **166 / 224 = 74 %** |
| Hauteur fixe en px seulement (36–40 px possibles) | 5 |
| **Aucune garantie de hauteur** | **53 (23 %)** |
| `min-h-[40px]` en dur | 259 |
| `min-h-[44px]` en dur | 10 |

Les 53 boutons non protégés sont concentrés là où c'est le plus gênant — les listes denses : `MedicineCatalog` 7, `ConsultationWindow` 5, `Pagination` 5, `PatientRecord` 5, `DoctorCalledPatient` 4, `PrescriptionModels` 4. Leurs hauteurs viennent de `py-[6px]` / `py-[7px]` sur du 12–13 px → **≈ 30–32 px réels**, très en dessous de 44.

### 5.2 Trois pièges supplémentaires

1. **`@media (pointer: coarse)` ne couvre pas les portables tactiles** (Surface, Lenovo Yoga — matériel courant en cabinet). Sur ces machines, `pointer: fine` est primaire et `any-pointer: coarse` est vrai. → ajouter la même règle sous `@media (any-pointer: coarse)`.
2. **Contrôles segmentés `TRACK`** (`h-[34px]`, `components/form.ts`) : 34 px, donc sous la cible ; seuls certains appels ajoutent `clinical-touch` (ex. `AddAllergyDialog:192`), rendant le même composant tactile ici et non tactile là.
3. **Pastilles de navigation du header** : `h-[36px]` ; le parent porte `touch-navigation` (donc 44 px sur pointeur grossier ✅) — mais l'inline `h-[36px]` crée une bataille `height` vs `min-height` et un dépassement possible du conteneur (`p-[3px]`, pas de hauteur fixe). À remplacer par `min-h-[36px]`.

**Recommandation structurante** : une seule règle globale, plutôt que 259 classes opt-in :

```css
@media (pointer: coarse), (any-pointer: coarse) {
  :is(button, [role="button"], a[href], summary, input[type="checkbox"], input[type="radio"]) {
    min-height: 44px;
  }
  .compact-touch { min-height: 36px; }   /* échappatoire explicite et documentée */
}
```

---

## 6. Responsive : desktop / tablette / mobile

### 6.1 La coquille

```tsx
<body className="flex h-[100dvh] overflow-hidden …">
  <main className="flex h-[100dvh] w-full flex-col overflow-hidden">
    <Header /> <Screen /> <Toasts />
```

Métaphore « poste de travail » : la page ne défile jamais, chaque section gère son propre défilement (`min-h-0` + `overflow-y-auto`). C'est cohérent et adapté au métier… **à condition que chaque écran ait son scroller**. Vérifié : Patients, Finances, Équipe, Paramètres, Dossier patient ont `overflow-y-auto` ; Agenda, Salle d'attente, Consultation ont des sous-scrolls `min-h-0` corrects.

**Risque mobile non couvert** : avec `h-[100dvh]` + `overflow-hidden` sur `body`, l'ouverture du clavier virtuel iOS/Android réduit la zone visuelle sans que le shell se réadapte (pas de `visualViewport`), et le `overflow-hidden` bloque le rebond/pull-to-refresh. À tester sur appareil réel (aucune capture mobile n'existe dans `captures/` : **la seule liste de captures est 1366×768**, ce qui est en soi le symptôme d'un produit pensé desktop).

### 6.2 Distribution des points de rupture

| Préfixe | Occurrences | Lecture |
| --- | --- | --- |
| `sm:` (640) | 264 | ajustements de padding/largeur |
| `md:` (768) | **40** | très peu — la tablette portrait n'est presque pas traitée |
| `lg:` (1024) | 42 | peu |
| `xl:` (1280) | **68** | **c'est le vrai point « desktop » du produit** |
| `2xl:` | 0 | — |

### 6.3 Matrice par écran

| Écran | ≥ 1280 (`xl`) | 1024–1279 (tablette paysage, portable 125 %) | 768–1023 | < 768 (mobile) |
| --- | --- | --- | --- | --- |
| Header | 1 ligne : logo, pastilles, date+heure, recherche, cloche, avatar | date+heure passent en `hidden` (sauf recherche fermée), pastilles sur 1 ligne | wrap sur 2 lignes, nav en `order-last` + `overflow-x-auto` ✅ | **2–3 lignes ≈ 90–110 px** dans un shell de 100dvh |
| Agenda | rail de filtres 232 px + grille semaine | rail **empilé au-dessus** de la grille (perte de hauteur) | idem | grille `min-w-[600px]` dans `overflow-auto` → **panoramique horizontal obligatoire** |
| Salle d'attente | 3 colonnes `md:grid-cols-3` | 3 colonnes | 3 colonnes dès 768 → **colonnes de 320 px** | 1 colonne empilée |
| Dossier patient | entête riche + 2 zones | idem (scroll unique) | idem | entête en `flex-wrap` |
| **Consultation** | formulaire 2fr + historique 1fr | ⚠️ **empilé** : l'historique passe *sous* le formulaire | idem | idem + onglets |
| Traitement chronique | 13 `xl:` | ⚠️ dégradé | | |
| Finances | KPI 4 col. + `[1fr_262px]` | KPI 2 col., résumé empilé | | |
| Équipe | liste + panneau max 760 px | idem | `md:grid-cols-2` | 1 col. |
| Patients | table `hidden md:block` + cartes `md:hidden` ✅ | table | table | **cartes** (bon pattern) |

**Deux défauts de responsive à corriger en priorité :**

1. **La tablette paysage 1024–1279 est le parent pauvre.** Les deux vues où la simultanéité compte — **Consultation** (écrire *en lisant* l'historique) et **Agenda** (filtrer *en voyant* la grille) — ne s'activent qu'à `xl`. Sur un iPad en paysage (1024–1180 px) ou un portable 1280 à 125 % de zoom (1024 px effectifs), le médecin perd la colonne d'historique et le rail de filtres. **Correctif** : passer ces deux layouts à `lg:` (1024) et réserver `xl:` au 3ᵉ panneau.
2. **`md:` est sous-exploité (40 usages)** alors que c'est la largeur tablette portrait réelle. Notamment `Waitingsection` force 3 colonnes dès 768 px → 3 × ~236 px de contenu utile, ce qui écrase les noms et les méta.

### 6.4 Défilement : « découvrable » ou caché ?

`DESIGN.md` exige un défilement visible ou découvrable. Mesure : `scroll-thin` 34 ✅, `subtle-scroll` 13 ✅, `overscroll-contain` 16 ✅, mais **`no-scrollbar` 9** — dont la grille de la semaine d'agenda (`ScheduleSection:542`) et le corps de `Modal` quand `touchClose` est faux. Or c'est précisément là que l'utilisateur doit comprendre qu'il reste du contenu (capture : la grille s'arrête net à 12:45, sans indice).

---

## 7. Revue d'écrans (captures 1366×768)

### 7.1 Consultation — la plus aboutie

**Points forts** : hiérarchie limpide (identité → motif → constantes → biologie → examen), zones fonctionnelles bien séparées, chronomètre et boutons d'état (Attente / Terminer) clairement distincts, marine réservé aux actions.

**Défauts relevés** (capture + code) :

1. **Groupement des constantes discutable** : la grille 2 colonnes aligne `Taille` avec `Glycémie` — deux grandeurs sans parenté clinique. Un regroupement `Signes vitaux` (TA, pouls, T°, FR, SpO₂) / `Anthropométrie` (poids, taille, IMC) / `Biologie` (glycémie) serait plus juste métier et faciliterait l'IMC calculé (aujourd'hui affiché « IMC — » en méta alors que poids et taille sont saisis juste à côté).
2. **Méta la plus utile = la moins lisible** : « Aucune mesure saisie · IMC — » est dans le gris le plus pâle de l'écran.
3. **Identité répétée 5 fois** : « Dr. A. Vance (Vous) » apparaît dans la pastille du motif *et* dans chacune des 4 cartes d'historique, chaque fois suivi de « · Données de démonstration ». Bruit visuel sur la colonne de droite, qui est une colonne de lecture rapide.
4. **Carte « Examen clinique » coupée** en bas de viewport sans indice de défilement.
5. Deux langages de bouton dans le même écran (§4.2).

### 7.2 Agenda (semaine) — le plus bruyant

1. **« Créneau libre » × ~30** en pastilles vertes pointillées : l'état vide domine visuellement les 2 vrais rendez-vous. Un médecin doit voir ses rendez-vous, pas ses disponibilités. → résumer par plage (`08:00 – 12:45 libre`) ou rétrograder en fond (hachures très claires, sans texte répété).
2. **Colonnes inégales / séparateurs faibles** : la grille se lit mal ; seuls les entêtes de jour et le bandeau « Aujourd'hui » portent la structure.
3. **Règle horaire incomplète** (08:00 / 09:00 / 10:00 / 12:00) : 11:00 semble absorbée par le contenu, ce qui casse le repère temporel.
4. **Défilement invisible** (cf. §6.4) et contenu tronqué à 12:45.
5. **État des filtres non signalé** : le bouton « Filtres » ne montre pas le nombre de filtres actifs, alors que la liste est filtrée.

### 7.3 Salle d'attente — le plus vide

1. **≈ 60 % de la surface est vide** (colonne centrale « 0 en attente » + colonne droite « Sans patient » ×2) alors que la colonne de gauche est dense. Les trois colonnes ont le même poids visuel : l'œil ne sait pas où est l'action.
2. **L'action primaire de l'écran est en fantôme** : « Arrivée » (blanc, filet gris) sur chaque ligne, alors que la seule pastille marine est un filtre (« Tous les médecins »). Inversion de la hiérarchie d'action.
3. **« Son coupé »** : libellé ambigu (notification ? audio ?) à côté de « Récemment sortis ».
4. Les cartes utilisent le même gris de surface que les panneaux vides → aucune distinction « contenu » / « contenant ».

### 7.4 Patients / Dossier

Le pattern *table ≥ md / cartes < md* est le bon et devrait servir de modèle aux autres écrans. Le dossier patient est la seule vue à 20 px de titre et à entête `flex-wrap` riche : c'est cohérent avec son statut de « fiche », à condition d'assumer la rupture d'échelle dans la doc.

---

## 8. Plan d'action priorisé

> **État au terme du P0 (branche `arena/9242ddcb-smartclinic`, non poussé)** : items 1, 2 (première vague : 24 sites), 4, 5 livrés ; item 3 annulé après vérification (faux positif) ; complété par l'unification des rouges et l'alias des jetons existants (334 remplacements dans 73 fichiers). Détail des preuves en fin de document.

### P0 — à faire avant toute nouvelle fonctionnalité (≈ 1 jour, risque quasi nul)

| # | Action | Fichiers | Gain |
| --- | --- | --- | --- |
| 1 | **Supprimer `Filters.tsx`** et son montage dans `AppShell` | 2 | −35 filtres SVG, −26,7 KB de source, −un piège |
| 2 | **Créer `components/ui/pill.tsx`** (`primary/secondary/ghost/danger` × `sm 36 / md 40 / lg 44`, `clinical-touch` intégré) et migrer les 38 fichiers | 38 | fin de 5 variantes, tactile homogène |
| 3 | **Corriger `#c3cad4` en texte** (`PrescriptionModels:192`) | 1 | échec WCAG 1,65:1 → 5,9:1 |
| 4 | **`FIELD` : `text-[16px] sm:text-body`** + erreur sur `--color-danger-ink` | 1 | fin du zoom iOS, un seul rouge d'erreur |
| 5 | **Règle tactile globale** `@media (pointer: coarse), (any-pointer: coarse)` | `globals.css` | +23 % de boutons protégés, hybrides couverts |

### P1 — cohérence du système (≈ 3–4 jours)

6. `--color-surface #f7f9fb`, `--color-hairline #e4e9f0`, `--color-hairline-soft #eef1f5`, `--color-ink-strong #0b1020` et codemod des 15 hex les plus fréquents (≈ 43 % de la dette).
7. `SectionHeader` (titre 17 px + méta + actions) et migration des 11 écrans → fin des 5 h1.
8. Aligner `ui/button.tsx` sur les jetons cliniques (`rounded-card` 10, `min-h-40`, `text-label`) **ou** le réserver aux surfaces `ui/*` en le documentant — mais décider.
9. `FIELD` → `rounded-field` (8 px) : rétablir la hiérarchie champs < cartes.
10. Ombres : 3 jetons (`card`, `popover`, `dialog`) au lieu de 18 valeurs.
11. Interdire `< 12 px` : remonter les 35 occurrences (dont `DoctorAvailability:233` à 7 px) — règle de lint.

### P2 — responsive et expérience clinique (≈ 1 semaine)

12. **Consultation et Agenda en `lg:`** (2 panneaux dès 1024) ; `xl:` pour le 3ᵉ panneau seulement.
13. Salle d'attente : 2 colonnes à `md`, 3 à `lg` ; action « Arrivée » en primaire ; repenser l'état vide pour récupérer la surface perdue.
14. Agenda : remplacer les ~30 « Créneau libre » par des plages résumées ; rétablir une barre de défilement découvrable (`scroll-thin` au lieu de `no-scrollbar`) ; indicateur de filtres actifs.
15. Consultation : regroupement métier des constantes (vitaux / anthropométrie / biologie) + IMC calculé ; dé-dupliquer « Dr X (Vous) · Données de démonstration ».
16. `fullScreenMobile` sur les 4 grands formulaires restants (Patient, Traitement chronique, Facturation, Permissions) — aujourd'hui 4 modales sur 53.
17. `Modal` : `aria-describedby` vers le sous-titre ; piège de focus filtrant les éléments `hidden`/`aria-hidden`.

### P3 — performance perçue (≈ 2–3 jours)

18. `next/dynamic` pour `ConsultationWindow`, `ChronicTreatmentWindow`, `PatientRecord` (0 usage aujourd'hui ; First Load 584 kB).
19. Index allégé pour `medicaments-product.json` (3,2 MB) + détail à la demande.
20. `next/image` pour les 7 `img` natifs (photos patients/médecins).

---

## 9. Ce que je recommande de **ne pas** toucher

- La palette marine/blanc/gris/citron : elle est médicalement crédible, sobre, et les contrastes sont mesurés AA. Aucune raison de la « moderniser ».
- Les jetons de statut (7 rôles avec encre dédiée) : c'est ce qui manque à 90 % des produits santé.
- Le pattern `clinical-touch` + media query pointeur : le principe est juste, il faut l'étendre, pas le remplacer par des tailles fixes partout.
- Le contrat clavier de `Modal` et la garde de brouillon : au-dessus de la moyenne du marché.
- Le shell « application plein viewport » : c'est le bon modèle pour un poste de cabinet ; le problème n'est pas le modèle, c'est que les paliers responsive et les scrollers internes ne suivent pas partout.

---

## 10. Limites de cet audit

- Les captures disponibles sont **toutes en 1366×768** et certaines précèdent l'état actuel du code (l'agenda n'y montre pas encore le rail de filtres, qui existe en `xl:` aujourd'hui). Aucune capture tablette/mobile n'existe : les constats responsive sont **déduits du code** (breakpoints, `min-w`, scrollers), pas observés.
- Chromium/axe ne sont pas exécutables dans cet environnement : pas de test automatisé de contraste effectif sur le rendu réel, pas de mesure de cibles au doigt réelle.
- Les ratios WCAG sont calculés sur les couleurs déclarées (sRGB, sans transparence) ; les compositions avec `/45` (voile de modale) ou les dégradés ne sont pas couverts.
- Aucune mesure de performance réelle (LCP/INP) : les chiffres de bundle cités proviennent du dernier `npm run build` connu sur cette lignée de commits.

---

## 11. Journal du P0 (livré, non poussé)

### Livré

| # | Action | Preuve |
| --- | --- | --- |
| 1 | `components/Filters.tsx` supprimé (35 filtres SVG, 26,7 KB, zéro référence) + montage retiré de `AppShell` | `git rm` ; `grep -rn "Filters" components/AppShell.tsx` → 0 ; route `/` **481 → 479 kB**, First Load **584 → 582 kB** |
| 2 | `components/ui/pill.tsx` créé : `Pill` (`primary/secondary/ghost/danger` × `36/40/48`) + constantes de migration `PILL_PRIMARY/SECONDARY/GHOST/DANGER` | migration de **26 sites dans 24 fichiers** ; les chaînes canoniques ne subsistent plus que dans `pill.tsx` et deux variantes à icône/largeur (`ConsultationWindow:970`, `ClinicalCatalog:35`) |
| 4 | `FIELD` : `text-[16px] sm:text-body` (fin du zoom iOS) + bordure/anneau invalides sur `--color-destructive` | `components/form.ts:4` |
| 5 | Règle tactile globale `(pointer: coarse), (any-pointer: coarse)` + échappatoire `compact-touch` + exclusions des éléments dimensionnés/absolus | `app/globals.css` ; `grep -c any-pointer` dans le CSS livré → 1 |
| + | Un seul rouge pour un rôle : `#b42318`, `#b4232a`, `#c0392b` → `--color-destructive` ; `#7f1d1d` → `--color-destructive-hover` (nouveau jeton) | 334 remplacements / 73 fichiers |
| + | Jetons ajoutés : `--color-secondary-hover #e6ebf2` (49 usages en dur), `--color-destructive-hover #7f1d1d` (10 usages) — et aliases `bg-[#f1f4f8]→bg-secondary`, `bg-[#eef2f7]→bg-accent`, `border-[#75808f]→border-input` | classes vérifiées dans `.next/static/css` : `.border-input`, `.bg-destructive`, `hover:bg-secondary-hover`, `hover:bg-destructive-hover` |
| + | `DESIGN.md` : primitive `Pill`, règle tactile globale, encre désactivée, rouge unique | doc à jour |

### Bug attrapé en cours de route (et verrouillé par un test)

La migration mécanique a produit **une interpolation inerte** : dans
`WaitingSection.tsx:520`, `${PILL_SECONDARY}` s'est retrouvé dans une chaîne à
**guillemets doubles**. Ni TypeScript ni le build ne le signalent : la classe
`${PILL_SECONDARY}` est simplement rendue telle quelle, le bouton perd toute sa
pastille. Corrigé en template literal, puis **verrouillé** par un nouveau test
`tools/design_system_test.ts` qui refuse désormais :

1. toute interpolation dans `className="…"` ;
2. le retour de `components/Filters.tsx` ou d'un `feConvolveMatrix` ;
3. la duplication des trois chaînes de pastille canoniques hors `pill.tsx` ;
4. les rouges et alias de jetons en dur (`#b42318`, `#9b1c1c`, `#c0392b`, `#f1f4f8`, `#75808f`, `#eef2f7`, `#e6ebf2`) ;
5. `bg-lime` + `text-white` ;
6. la règle tactile et l'échappatoire `compact-touch` ;
7. `FIELD` en 14 px ou avec un rouge hors jeton.

### Vérifications

```
npx tsc --noEmit                → 0 erreur
npx tsc -p tsconfig.tools.json  → 0 erreur
npm test                        → 94/94 tests de logique réussis (dont design_system_test)
npm run build                   → ✓ / 479 kB · First Load 582 kB
GET / (next start)              → 200 · 23 722 octets · 0 feConvolveMatrix · 0 interpolation inerte
```

Le périmètre couleur est passé de **1 640 à 1 302** hexadécimaux en dur dans les
`.tsx` (−21 %), sans aucune modification de valeur visuelle : chaque remplacement
vise un alias exact de jeton (`#f1f4f8` → `bg-secondary`, `#9b1c1c` →
`bg-destructive`, `#75808f` → `border-input`) ou unifie un rouge d'erreur.

### Reste à faire (P1)

- **61 pastilles d'action** dans **31 fichiers** encore en classes littérales (chacune dévie par le padding, la police, l'anneau de focus ou une largeur `w-full`) : `PatientRecord` 8, `ChronicTreatmentWindow` 6, `PermissionsDialog` 4, `ConsultationPrescriptionPanel` 3, `FinancesSection` 3, `TeamSection` 3, `WaitingSection` 3… Chaque site demande une décision visuelle courte (padding commun, icône, largeur) : c'est le prochain lot mécanique.
- **9 boutons-icônes ronds** (`size-[40px]`) à faire passer sur un futur `IconPill` (même contrat de focus, `aria-label` obligatoire).
- `FIELD` reste en `rounded-[14px]` alors que `--radius-field` vaut 8 px : décision **visuelle** (P1), volontairement hors P0 pour ne pas changer l'aspect des formulaires sans validation.

---

## 12. Journal du P1 (livré, non poussé)

### Pastilles : composition au lieu de recopie

Le P0 avait ramené les chaînes canoniques à `pill.tsx`. Restaient **58 pastilles d'action** en
classes littérales, avec des densités toutes différentes (`px-[9px]` → `px-[16px]`, `py-[5px]` →
`py-2`, `text-meta` ou `text-label`) : impossible de les uniformiser sans casser des mises en page
calées au pixel.

Décision : **séparer le comportement de la géométrie**. `PILL_BASE` porte les invariants (arrondi
complet, graisse, `leading-none`, transition, anneau de focus, curseur de désactivation),
`PILL_TONE.primary|secondary|ghost|danger` porte la couleur et le survol, et chaque site conserve
sa densité :

```tsx
className={`${PILL_BASE} ${PILL_TONE.secondary} min-h-[40px] px-[12px] py-[7px] font-text text-label`}
```

Résultat mesuré :

| Indicateur | Avant P1 | Après P1 |
| --- | --- | --- |
| Sites partageant la primitive | 26 | **90** (dans 45 fichiers) |
| Pastilles d'action en classes littérales | 58 | **10**, toutes justifiées |
| Tabulateurs segmentés dupliqués | 5 | **0** (`PILL_SEGMENT` + `_ON`/`_OFF`) |
| `rounded-[14px]` / `rounded-[12px]` | 12 / 20 | **0** (`rounded-panel` / `rounded-surface`) |

Les 10 exceptions, volontaires : `Header:275` (survol + `focus-visible:bg`), `PatientRecord:548`
et `WaitingSection:341` (pastille **contour** `bg-white ring-1`, une variante qui n'existe pas
encore), `PatientRecord:824/966`, `MedicineManagement:40`, `PrescriptionPrintPreferences:11`,
`PermissionsDialog:120`, `PatientLookup`-like conditionnels, `PatientPhotoDialog` et
`ChronicTreatmentWindow` (constantes de module désormais recomposées). Chacune demande une
variante nommée (`outline`, `soft-ink`, `toggle`) : c'est le lot suivant.

### Rayons : la hiérarchie est rétablie

| Élément | Avant | Après |
| --- | --- | --- |
| `FIELD` (tous les champs cliniques) | `rounded-[14px]` | **`rounded-field` 8 px** |
| `ui/input`, `ui/textarea` | `rounded-card` 10 px | **`rounded-field` 8 px** |
| Sections d'écran | `rounded-[12px]` (20 sites) | `rounded-surface` 12 px (jeton) |
| Fenêtres, popovers, toasts | `rounded-[14px]` (12 sites) | `rounded-panel` 14 px (jeton) |

Un champ (8 px) est désormais **moins arrondi** que la carte qui le porte (10–12 px) : la forme
redevient le signal de la fonction. Deux jetons remplacent 32 valeurs arbitraires **sans déplacer
un pixel** sur les surfaces ; seul le rayon des champs change, et c'est la décision demandée.

### Garde-fous ajoutés au test

`tools/design_system_test.ts` vérifie maintenant en plus :

- ≥ 70 sites composés, et **aucun** ne recopie `rounded-full`, `clinical-touch` ou
  `focus-visible:outline-2` (invariants portés par `PILL_BASE`) ;
- `FIELD` en `rounded-field`, et l'absence de `rounded-[14px]` / `rounded-[12px]` ;
- l'export de `PILL_BASE`, `PILL_TONE`, `PILL_SEGMENT`.

### Vérifications

```
npx tsc --noEmit                → 0 erreur
npx tsc -p tsconfig.tools.json  → 0 erreur
npm test                        → 94/94
npm run build                   → ✓ 8,8 s · 479 kB · First Load 581 kB
GET /                           → 200 · 0 interpolation inerte
Classes livrées (CSS)           → .rounded-field / .rounded-panel / .rounded-surface
                                  = var(--radius-field | --radius-panel | --radius-surface)
Hex en dur dans les .tsx        → 1 640 → 1 302 (P0) → 1 257 (P1)
```

### Incidents de la migration (et ce qu'ils apprennent)

1. **P0** : interpolation dans une chaîne à guillemets doubles → classe littérale `${…}` rendue à
   l'écran, invisible pour `tsc` et pour le build. Corrigé, puis interdit par test.
2. **P1** : un ternaire `${on ? … : …}` déjà présent a été re-ternarisé par un remplacement trop
   naïf (4 fichiers cassés, `tsc` a parlé immédiatement). Restauration par `git checkout`, puis
   remplacement des **littéraux d'état** (`"bg-navy text-[#e6eff9]"` → `PILL_SEGMENT_ON`) sans
   toucher au ternaire.
   Leçon : sur du JSX, remplacer des *valeurs* (jetons, littéraux) est sûr ; réécrire des
   *structures* (ternaires, préfixes) doit être fait expression par expression, pas par regex
   globale.

---

## 13. Journal P1-bis : variantes et seuil `lg` (livré, non poussé)

### Variantes de pastille

| Variante | Rôle | Sites |
| --- | --- | --- |
| `PILL_TONE.outline` | action bordée sur blanc, anneau neutre unique | **18** dans 10 fichiers |
| `PILL_TONE.soft` | action tertiaire sur surface teintée | 1 (RoomsSetting) |
| `PILL_TOGGLE` + `_ON`/`_OFF` | bascule à deux états (`aria-pressed` exigé) | 2 (filtres d'historique du dossier, « À jeun ») |
| `PILL_SEGMENT` + `_ON`/`_OFF` | tabulateurs segmentés | 5 |

Le gain le plus concret est `outline` : **dix couleurs d'anneau** différentes
(`#dbe2ec`, `#d5dde7`, `#ccd7e3`, `#cdd7e3`, `#aebccc`, `#e1e7ef`, `#cbd3dd`, `#cbd4df`,
`#cbd9ed`, `#e4e9f0`) décrivaient le même geste. Il n'en reste qu'une.

### État réel du parc de pastilles

| Famille | Nombre |
| --- | --- |
| Sites employant la primitive | **282** dans 47 fichiers |
| Bascules conditionnelles à état propre | 25 |
| Autres densités / encres spécifiques | 25 |
| Pastilles sémantiques (alerte, danger atténué, information) | 10 |
| Contours à anneau non neutre | 4 |
| Contour par `border` plutôt que `ring` | 1 |

Les 65 sites restants ne sont **pas** des oublis : ce sont des états que la
primitive ne nomme pas encore (bascules à trois états, alertes) ou des densités
volontairement différentes. La règle appliquée : on ne normalise pas un site dont
la sémantique diffère ; on ajoute une variante nommée quand le besoin est partagé.

### Seuil de mise en page : `lg` (1024) au lieu de `xl` (1280)

| Vue | Avant | Après |
| --- | --- | --- |
| Consultation | formulaire + historique empilés jusqu'à 1280 | **deux panneaux dès 1024** (`lg:flex-row`, colonnes `2fr / 1fr`) |
| Agenda | rail de filtres au-dessus de la grille jusqu'à 1280 | **rail 232 px à côté de la grille dès 1024** |

Motif : l'iPad en paysage (1024–1180) et un portable 1280 à 125 % de zoom
(1024 px effectifs) sont des configurations de cabinet courantes ; à ces largeurs,
le médecin perdait la colonne d'historique — c'est-à-dire précisément la fonction
qui justifie l'écran à deux panneaux. `xl` reste le seuil du **troisième** panneau.

### Vérifications

```
npx tsc --noEmit                → 0
npx tsc -p tsconfig.tools.json  → 0
npm test                        → 94/94 (garde-fous étendus : tons, bascules, seuil lg)
npm run build                   → ✓ 12,3 s · 479 kB · First Load 581 kB
CSS livré                       → .lg\:flex-row, .lg\:w-\[232px\], .lg\:flex-\[2_1_0%\]
```

### Incident

`RoomsSetting` : un remplacement de préfixe a laissé une chaîne non refermée
(`…outline-navy"` en fin de littéral). `tsc` a échoué immédiatement, correction
en une passe. Leçon identique à la précédente : sur des attributs `className`,
remplacer la **valeur entière** de l'attribut, jamais un préfixe au milieu d'un
littéral.

## 14. Lot P2 — la salle d’attente à deux couloirs, et le bruit des créneaux libres

Deux défauts mesurés à l’audit, restés ouverts après P0/P1/P1-bis. Aucun changement de
comportement clinique : les mêmes actions, les mêmes permissions, les mêmes données. Ce lot ne
touche que la mise en page, la hiérarchie d’action et le rendu des créneaux libres.

### 14.1 Le tableau de la salle d’attente démarrait à trois colonnes dès 768 px

| Élément | Avant | Après |
| --- | --- | --- |
| Grille du tableau | `md:grid-cols-3` — **trois couloirs dès 768 px** | `md:grid-cols-2 lg:grid-cols-3` — **deux dès 768, trois dès 1024** |
| Hauteurs de rangée | une seule rangée implicite | `md:grid-rows-[minmax(0,1fr)_auto]`, `lg:grid-rows-1` |
| Panneau « Médecins et salles » | troisième colonne de 228 px | `md:col-span-2 lg:col-span-1` : pleine largeur sous les deux files |
| Liste des médecins | une carte par ligne | deux cartes par ligne à `md` (`md:grid md:grid-cols-2 md:items-start`), une à `lg` |
| Action de ligne « Arrivée » | pastille blanche bordée | `PILL_TONE.primary` (marine pleine), état désactivé explicite |
| Action de ligne « Appeler » | pastille blanche bordée | `PILL_TONE.primary` |
| « Libérer la salle de consultation » | classes recopiées (`ring-[#e4e9f0]`) | `${PILL_BASE} ${PILL_TONE.outline}` |
| « Remettre en attente … » | classes recopiées (`bg-[#eef1f5]`) | `${PILL_BASE} ${PILL_TONE.secondary}` |
| « Voir le dossier » (dialogue) | classes recopiées | `${PILL_BASE} ${PILL_TONE.secondary}` |

À 768 px, trois couloirs laissent ≈ 202 px utiles par panneau après les marges (768 − 30 de
coque − 32 de section − 20 de gouttières, ÷ 3) : l’avatar (28 px), l’heure (32 px), le nom et la
pastille d’action ne tiennent plus sur une ligne, chaque rangée se replie sur trois lignes et la
surface utile du tableau se perd en hauteurs de repli. À deux couloirs, la même rangée tient sur
une ligne et les deux files qui agissent sur **la même queue** (« Arrivée » et « Appeler ») restent
côte à côte — c’est leur simultanéité qui justifie l’écran, pas celle des salles. Le panneau des
médecins, lui, n’agit pas sur la file : il passe dessous, en pleine largeur.

### 14.2 Règle ajoutée : une ligne, une action pleine

Une seule pastille marine pleine par rangée — « Arrivée » dans la file des attendus, « Appeler »
dans la salle d’attente. Le reste est secondaire ou contour. Deux actions pleines dans la même
rangée ne hiérarchisent plus rien ; c’était le cas avant ce lot, où les deux étaient blanches et
bordées, donc également muettes.

### 14.3 Le bruit des créneaux libres

Registre réel de la démonstration : `doctorSchedule(...).slotMinutes` = **15 minutes**, journée
08:00–17:00 → `generateAgendaSlots` produit **36 créneaux par médecin**, 72 pour deux médecins.
Dans la vue Jour filtrée sur un médecin, la matinée libre (16 créneaux) et l’après-midi (20)
s’affichaient donc en **36 rangées « Créneau libre · Réserver »**, qui noient les rendez-vous
réels — c’est le sens du constat « ~30 pastilles ».

Nouveau module `lib/agenda-free-runs.ts` (pur, testé) :

| Règle | Comportement |
| --- | --- |
| Créneau réservé | toujours une ligne à part entière ; il **coupe** la plage |
| Créneau libre contigu, même médecin, écart ≤ 30 min | ajouté à la plage courante |
| Créneau libre **non proposable** (hors horaires, médecin archivé) | ignoré **et** ferme la plage : aucun résumé ne franchit un trou |
| Plage de moins de 3 créneaux | rendue en ligne ordinaire : le résumé coûterait plus qu’il ne gagne |
| Écart > 30 min (cadence 30 acceptée, trou réel refusé) | nouvelle plage |

Rendu : une ligne de résumé (« 16 créneaux libres · 08:00 – 11:45 », médecin · salle · « choisissez
l’heure »), puis **une pastille par heure** — chaque heure reste réservable d’un seul geste. Aucune
heure n’est retirée, aucun menu à ouvrir : la densité baisse, la précision reste. La pastille porte
`data-agenda-booked="false"` (même crochet de test que les lignes existantes), un `aria-label`
complet (« Réserver le créneau de 09:15 · ven. 25 déc. · Dr X · Salle 1 ») et `aria-disabled` quand
le profil n’a pas `schedule.book`.

Sur 36 créneaux libres d’une journée vide : **36 rangées → 2 plages** (matin, après-midi), la
hauteur de la liste passe d’environ 36 × 45 px à 2 × ≈ 110 px, et les rendez-vous redeviennent
visibles sans défiler.

### 14.4 Barre de défilement découvrable

La liste du jour (`overflow-y-auto`) et chaque période en `lg` portent désormais `scroll-thin`
(barre de 6 px, pouce `#c9d2e0`) au lieu d’un défilement sans indice visuel. Le conteneur reste
`tabIndex={0}` avec anneau de focus : le défilement clavier est inchangé.

### 14.5 Vérifications

```
npx tsc --noEmit                          → 0
npx tsc -p tsconfig.tools.json            → 0
npm test                                  → 95/95 (nouveau : agenda_free_runs_test.ts)
npm run build                             → ✓ 11,6 s · / 479 kB · First Load 582 kB
tools/design_system_test.ts               → garde-fous 10 et 11 (seuils du tableau, plages libres)
CSS livré                                 → .md\:grid-cols-2, .md\:grid-rows-[minmax(0,1fr)_auto],
                                            .lg\:grid-cols-3, .lg\:grid-rows-1, .md\:col-span-2,
                                            .aria-disabled\:opacity-50, .scroll-thin
Bundle client                             → « choisissez l’heure » présent (échappé \xe9 par SWC)
GET /                                     → 200 · 23 843 octets · interpolations inertes 0
```

Limite explicite : **aucune vérification visuelle par navigateur** dans cet environnement
(Chromium/axe indisponible). Les seuils sont prouvés par les utilitaires effectivement livrés dans
le CSS compilé, la logique de plages par `tools/agenda_free_runs_test.ts` (8 scénarios : journée
libre, rendez-vous au milieu, paire, cadence 30, trou de 45, deux médecins, créneau non proposable,
jour plein) et le rendu par la présence des libellés dans le bundle. Le contrôle à 320 / 768 / 1024
/ 1440 px reste à faire dans un vrai navigateur.

## 15. Lot P3 — une seule action dominante, et le troisième panneau refusé

### 15.1 Dossier patient : l’action dominante dépend de l’état, pas de l’ordre des boutons

Le bandeau du dossier portait jusqu’à quatre boutons de même poids visuel, dont une
« Nouvelle consultation » recopiée à la main (`bg-navy text-[#f5fdff] hover:brightness-125
active:scale-[0.99] focus-visible:outline-[#0b1020]`) et une « Reprendre la saisie » ambre, plus
discrète que la précédente alors qu’elle était le bon geste.

| État du dossier | Avant | Après |
| --- | --- | --- |
| Aucune saisie en attente | « Nouvelle consultation » marine (recopiée), « Reprendre » absent | « Nouvelle consultation » = `PILL_TONE.primary` |
| Une consultation mise en attente | « Nouvelle consultation » **marine** + « Reprendre la saisie » **ambre** | **« Reprendre la saisie » = `PILL_TONE.primary`**, « Nouvelle consultation » = `PILL_TONE.secondary` |
| Profil sans droit de prescrire | « Nouvelle consultation » gris ad hoc | `PILL_PRIMARY_OFF`, identique partout |
| Dossier archivé | bouton actif mais `disabled` gris | inchangé (`disabled` + `PILL_PRIMARY_OFF` en repli) |

Règle ajoutée au contrat : **une seule action dominante par zone**, et « reprendre prime sur
créer ». L’ambre de mise en attente reste employée là où elle décrit un **état** (badge « En
attente » de la fenêtre de consultation, bandeau « Dossier archivé ») et non une action : une
pastille ambre d’action n’a plus de site.

Deux commandes d’icône du même écran sont passées à la composition (`retour`, 40 px, et
`modifier les détails`, 40 px) : mêmes cibles, anneau `#dbe2ec` unique au lieu de trois valeurs.

### 15.2 Les six dernières actions principales recopiées

| Fichier | Action | Avant | Après |
| --- | --- | --- | --- |
| `PatientsSection.tsx` | Ajouter le patient | `bg-navy text-[#f5fdff] …` | `PILL_PRIMARY_ON` / `PILL_PRIMARY_OFF` |
| `TeamSection.tsx` | Ajouter membre | idem | idem |
| `LabTestsPanel.tsx` | Imprimer le bilan | idem (sans anneau de focus) | `PILL_PRIMARY_ON`, indisponible inchangé |
| `PrescriptionModels.tsx` | Nouveau modèle | idem, `h-[40px]` | `${PILL_BASE} ${PILL_TONE.primary}` + géométrie |
| `PrescriptionTemplates.tsx` | Créer un modèle | idem | idem |
| `PatientRecord.tsx` | Nouvelle consultation | idem | `PILL_TONE.primary` selon l’état |

Il reste exactement **trois** usages de l’encre `#f5fdff`, tous légitimes : deux **bascules**
(`ChronicTreatmentWindow` « Modifier » actif, `PaymentDialog` méthode de paiement active — elles
gardent leur paire ON/OFF) et un **bandeau marine** de `PreConsultationWindow`. Aucune action
principale ne recopie plus l’encre ni le gris « qui a l’air cliquable ».

### 15.3 Refus documenté : pas de troisième panneau dans la Consultation à 1280

Le lot précédent a ramené les deux panneaux à `lg` (1024) et réservé `xl` (1280) au **troisième**.
Mesure avant de l’implémenter — largeur utile = largeur de fenêtre − 30 px (`px-[15px]`) − 44 px
(`px-[22px]`) − 12 px de gouttière (`gap-3`), puis partage 2fr / 1fr :

| Fenêtre | Contenu utile | Formulaire (2fr) | Historique (1fr) | Trois colonnes égalent |
| --- | --- | --- | --- | --- |
| 1024 | 938 | **625** | 313 | 305 |
| 1280 | 1194 | **796** | 398 | 390 |
| 1920 | 1834 | **1223** | 611 | 598 |

Décision : **non**. Deux raisons, dans cet ordre.

1. **Il n’y a pas de troisième bloc.** L’onglet « Consultation » contient exactement deux
   ensembles : le `fieldset` (motif, constantes, examen, diagnostics, conduite) et l’historique.
   Les trois autres onglets (Ordonnance, Biologie, Facturation) sont mono-bloc. Un troisième
   panneau afficherait du vide ou forcerait à sortir les diagnostics du formulaire — c’est-à-dire à
   casser l’ordre clinique constantes → examen → diagnostics → conduite et à créer une seconde
   zone défilante côte à côte.
2. **Le prix serait de 406 px sur le formulaire.** À 1280, trois colonnes donnent 390 px chacune :
   le formulaire perdrait la moitié de sa largeur (796 → 390) pour gagner une colonne sans
   contenu. À 1024, il tomberait à 305 px — moins que la largeur d’un téléphone de 390 px.

`xl` reste donc le seuil du troisième panneau **dans le contrat**, mais aucune vue ne l’emploie
encore : c’est une réserve nommée, pas un oubli. La même mesure explique le deuxième point.

### 15.4 Pourquoi les libellés d’onglets sont abrégés dès 1280

La barre de la fenêtre de consultation est forcée sur **une seule ligne** à partir de `xl`
(`xl:flex-nowrap`) pour que la rangée d’outils ne saute pas pendant la saisie. Cette ligne doit
tenir six groupes : retour, identité + allergies, onglets (4), statut/durée, mise en attente,
terminer. À 1280, les libellés complets ne tiennent pas : ils s’abrègent donc (`Consult.`, `Ordo`,
`Bio`, `Fact.`) **uniquement** à partir de `xl`, les libellés entiers revenant en dessous, où la
rangée a le droit de se replier. Chaque onglet conserve son nom accessible complet
(`aria-label`), l’abréviation n’est qu’un affichage. C’est un compromis assumé et mesurable, pas un
résidu.

### 15.5 Vérifications

```
npx tsc --noEmit                → 0
npx tsc -p tsconfig.tools.json  → 0
npm test                        → 95/95
npm run build                   → ✓ 10,1 s · / 479 kB · First Load 582 kB
tools/design_system_test.ts     → garde-fous 12 et 13 (action principale composée,
                                  « reprendre prime sur créer », encre `#f5fdff` interdite
                                  sur une action principale)
CSS livré                       → .bg-navy, .active\:scale-\[0\.99\], .bg-\[#eef1f5\], .outline-navy
GET /                           → 200 · 23 843 octets · interpolations inertes 0
```

Limite explicite : toujours **aucun contrôle visuel navigateur** dans cet environnement. Les
gains sont donc prouvés par le typage, le build, les garde-fous de source et les utilitaires
livrés dans le CSS compilé — pas par une capture.

## 16. Lot P4 — la bascule sur le teal de la référence (livré, non poussé)

Décision utilisateur : **porter le langage teal** de `https://doctor-seven-phi.vercel.app/` dans le
dépôt. Le navy cesse d’être la couleur d’action ; il survit en chrome (rail) et en encre forte.

| Rôle | Avant (`DESIGN.md`) | Après (livré) | Contraste (calculé) |
|---|---|---|---|
| Action primaire | navy `#232c44` | **`#057b86`** | 5,02 sur blanc · 4,62 sur fenêtre |
| Action primaire, survol | `#1b2338` | `#056d77` | 6,07 / 5,59 |
| Fond d’action douce | lime `#aae009` | `#e6f5f6` | encre `#057b86` dessus |
| Rail / chrome | navy `#232c44` | `#10253b` | 15,56 |
| Encre forte | `#0b0f1a` | `#14212c` | 16,36 |
| Encre atténuée | `#59626e` | `#5c6874` | 5,70 / 5,24 |
| Filet | `#dbe2ec` | `#dbe3e9` · doux `#ecf1f4` | — |
| Fenêtre | `#edeff3` | `#f3f6f7` | — |
| Succès doux / encre | — | `#e6f5ee` / `#1b7a52` | 5,31 ; 4,72 sur le doux |
| Alerte doux / filet / encre | — | `#fcf2df` / `#c59e67` / `#8a5a12` | 5,91 ; 5,32 |

Écarts assumés par rapport à la référence, tous justifiés par AA : la référence écrit l’action en
`#06838f` (4,52 sur blanc) et ses pastilles succès/alerte tombent à 4,12 / 4,47 ; le dépôt garde
**l’intention** (teal d’action, pastilles douces) et corrige **la valeur**. Six teintes de texte de
la référence échouent AA (relevé : 7 échecs) : aucune n’a été portée.

Balayage de classes : `bg-navy` → `bg-primary` 52, `ring-navy` → `ring-primary` 29,
`outline-navy` → `outline-primary` 162, `border-navy` → `border-primary` 17, `hover:bg-navy` → 5,
encre `#e6eff9` → `text-white` 19 ; résidus `bg-navy`/`outline-navy` **0**. `text-navy` (encre
forte) et `accent-navy` conservés à dessein.

Garde-fou **14** ajouté à `tools/design_system_test.ts` : jeton teal présent, classes d’action
navy interdites, action principale teal dans ≥ 40 fichiers.

```
npx tsc --noEmit                 → 0
npx tsc -p tsconfig.tools.json   → 0
npm test                         → 95/95
npm run build                    → ✓ 13,0 s · / 479 kB · First Load 582 kB
CSS livré                        → .bg-primary 13 · .ring-primary 10 · .outline-primary 2 ·
                                   .bg-rail 1 · .bg-navy 0 · .outline-navy 0
```

## 17. Lot P5 — le chrome de l’écran Patients (livré, non poussé)

Le panneau « Mes patients » reprend la **géométrie mesurée** de la référence (voir
`PIXEL_AUDIT_PARAMETRES_PATIENTS.md`) sans emprunter ses valeurs non conformes.

| Élément | Référence mesurée | Porté | Note |
|---|---|---|---|
| En-tête d’écran | icône tuile + titre + sous-titre | idem, tuile 40 px `rounded-[10px]` | le titre seul remplaçait l’en-tête |
| Cartes de chiffres | 4 × 297 × 87, rayon ≈ 10, gouttière 18 | `grid-cols-4` (lg), rayon **10** (`rounded-card`), gouttière 12 | gouttière réduite : 18 px casse la colonne de contenu à 1 024 px |
| Carte : chiffre | 20 px / 600 | idem, `tabular-nums` | |
| Carte : libellé | 12 px atténué | `text-meta` + `text-ink-muted` | |
| Segments Actifs/Archivés | pilules pleines | pilules **teal douces** `bg-primary-soft` + `text-primary`, bord `primary` | état actif lisible sans fond saturé, AA 5,02 |
| Barre d’outils | recherche 296 × 38 sous les segments, bouton primaire 135 × 34 à droite | recherche `w-full sm:w-[360px]`, bouton primaire `min-h-[40px]` | **cible tactile 40 px conservée** : la référence est à 34 px, sous le seuil du contrat |
| En-tête de tableau | 38 px, `#f9fafb` | `h-[38px]`, `bg-[#f9fafb]`, encre `#5c6874` | encre de la référence (`#9eb0b9`, 2,24) refusée |
| Lignes | 56–57 px | `py-[14px]` sur les cellules (≈ 56 px) | |
| Chiffres des cartes | inventés par la référence (« nouveaux ce mois ») | **aucun champ de date de création** : les quatre chiffres dérivent du registre réel (actifs, suivis, antécédents, archivés) | pas de donnée fabriquée |

Le vide de 675 px de la barre d’outils de la référence est comblé autrement : segments + action
primaire sur une ligne, recherche pleine largeur en dessous — la même hiérarchie, sans le trou.

```
npx tsc --noEmit                 → 0
npx tsc -p tsconfig.tools.json   → 0
npm test                         → 95/95
tools/design_system_test.ts      → OK (14 garde-fous)
npm run build                    → ✓ · / 480 kB · First Load 582 kB
CSS livré                        → .bg-primary-soft · .rounded-tile · .rounded-card · .text-success-ink
```

Limite explicite : **aucun contrôle visuel navigateur** ici (Chromium/axe indisponibles). Les
gains sont prouvés par le typage, les garde-fous de source, le build et les utilitaires compilés.

Reste ouvert : la copie `doctor-source.zip` du Drive (924 535 octets, id
`1nY28u_3z-zmvbVTxIHXTyjBtg9275mY8`) n’a **pas pu être extraite** — le bac à sable n’a aucune
sortie réseau (curl vers `drive.google.com` → 000) et le connecteur ne renvoie que du base64 en
ligne. Aucune valeur de ce lot n’en dépend : les cibles viennent des captures mesurées.

## 18. Lot P6 — le citron quitte le dépôt (livré, non poussé)

Le citron `#aae009` était la dernière couleur d’identité de l’ancienne charte. Il portait trois
rôles : pastille de statut positif, remplissage de données (barres, occupance, progression) et
point « en ligne ».

| Site | Avant | Après |
|---|---|---|
| Pastilles de statut (6 fichiers + 2 sélecteurs) | `bg-lime text-[#315610]` | `bg-success-soft text-success-ink` (1,56 → **5,31** sur le fond) |
| Jetons de statut (`lib/ui-status.ts`) | `#aae009` / `#315610` | `--color-status-success` `#e6f5ee` / `-ink` `#1b7a52` |
| Barre catégorielle des finances | `bg-lime` (4ᵉ série) | `bg-primary` |
| Progression de facture, points d’état, occupance d’équipe | `bg-lime` | `bg-success-ink` |
| Bloc de disponibilité | `bg-lime` + filet vert foncé | `bg-primary-soft` + filet `rgba(5,123,134,.16)` |
| Point « en ligne » de l’en-tête | `bg-[#aae009]` | `bg-success-ink` |

Jetons `--color-lime` et `--color-lime-ink` **supprimés** ; aucun résidu `bg-lime`, `#aae009`,
`#315610`, `#c6f067` dans `components/`, `app/`, `lib/`. Garde-fou **15** ajouté à
`tools/design_system_test.ts` (jeton citron interdit, encre de statut `#1b7a52` exigée, résidus
bannis fichier par fichier).

```
npx tsc --noEmit                 → 0
npx tsc -p tsconfig.tools.json   → 0
npm test                         → 95/95
tools/design_system_test.ts      → OK (15 garde-fous)
npm run build                    → ✓ 10,8 s · / 480 kB · First Load 582 kB
CSS livré                        → .bg-success-soft 1 · .bg-success-ink 1 · .bg-status-success 1 ·
                                   .bg-lime 0
```

## 19. Lot P7 — la source de la référence est arrivée (livré, non poussé)

`doctor-source.zip` a été récupéré par `git` depuis `origin/main` du dépôt GitHub
(`ab8ce52`, blob `9eb9e5ef…`, 924 535 octets) — le bac à sable n’a aucune sortie réseau hors
`github.com`, mais `git fetch` suffit. Archive extraite **hors du dépôt**, dans
`/home/user/doctor-source/` : 155 fichiers, application Vite/React, un seul fichier de style
`src/index.css` (2 067 lignes) contenant le `@theme` et la couche `components` en BEM.

### Ce que la source dit vraiment

| Famille | Valeurs de la source |
|---|---|
| Encre | texte `#14212c` · secondaire `#47606f` · atténuée `#63808f` · effacée `#8ca3ae` · désactivée `#c6d3da` |
| Teal | primaire `#06838f` · foncé `#056774` · clair `#e7f5f6` · vif `#0aa3ae` · très clair `#cdebee` |
| Surfaces | fenêtre `#f4f7f8` · relevée `#f9fafb` · survol `#eef3f5` · carte `#fff` |
| Filets | `#dbe3e9` · doux `#ecf1f4` · fort `#c3d0d7` |
| Chrome | rail `#0b1d2e` · rail clair `#122840` · onglet actif `#0aa3ae` · textes blancs 85 %/64 %/55 % |
| Rayons | xs 4 · sm 6 · md 8 · lg 12 · xl 16 · 2xl 20 · full |
| Typo | xs 10,5 · sm 11,5 · base 12,5 · md 13,5 · lg 15 · xl 17 · 2xl 19 · 4xl 26 ; titres **Manrope 800**, corps Inter |
| Tailles de contrôle | bouton 28/34/40 · champ 36 · cible tactile 44 |
| Espacements | 4 8 12 16 20 24 28 32 40 48 ; gouttière et marge de page 16 ; rail 260/68 |
| Ombres | `0 1px 3px #0b1d2e0f, 0 1px 2px #0b1d2e0a` (sm) · focus `0 0 0 3px #06838f38` |

Blocs clés : `.page-card` (rayon 16, filet `#ecf1f4`, `shadow-sm`), `.page-header__icon`
(36 px, rayon 12, dégradé blanc → `#e7f5f6`, cerclage `#cdebee`), `.page-header__title`
(Manrope 26/800, `-0.03em`), `.tab-bar--folder` (coins hauts 12, filet `#dbe3e9`, badge 16 px
qui passe en teal plein), `StatCard` (rayon 12, libellé capitales 10,5/700 `0.06em`, valeur 24/800),
`DataTable` (en-tête `#f9fafb` 10,5/800 `0.07em`, cellules `11px 14px`, conteneur rayon 12,
pagination 30 px rayon 8).

### Ce qui a changé dans le dépôt

- **Jetons** : `--color-navy` et `--color-rail` → `#0b1d2e` (rail de la source), plus
  `rail-light #122840`, `rail-active #0aa3ae`, `text-secondary #47606f`, `surface #f4f7f8`,
  `surface-raised #f9fafb`, `surface-hover #eef3f5`, `border-strong #c3d0d7`,
  `primary-light #e7f5f6`, `primary-xl #cdebee`, `primary-mid #0aa3ae`, `primary-dark #056774`.
  `--color-window` passe à `#f4f7f8` (la surface de la source).
- **Échelle des rayons alignée sur la source** : tuile 7 → **6**, carte 10 → **12**,
  surface d’écran 12 → **16**, fenêtre 14 → **20**. La règle de hiérarchie tient toujours
  (champ 8 < carte 12 < écran 16 < fenêtre 20).
- **Trois primitives portées** : `components/ui/page-header.tsx`, `components/ui/stat-card.tsx`,
  `components/ui/folder-tabs.tsx`.
- **Écran Patients** : en-tête `.page-header` (pastille 36, titre Manrope 26/800, sous-titre 12,5),
  quatre cartes de chiffres dans l’ordre de la source (Total teal, Actifs vert, Mineurs ambre en
  alerte, Inactifs atténué à 75 %), onglets dossier Actifs/Archivés avec badge de compte,
  barre d’outils de 34/40 px avec recherche plafonnée à 300 px puis « Rafraîchir » et
  « Nouveau patient », carte d’écran rayon 16 + `shadow-sm` + filet doux.
- **Colonnes alignées** : Patient (avatar 32, nom 13,5/700, dossier en mono + âge + sexe) ·
  Statut (pastille verte/neutre) · Téléphone (mono 11,5) · Naissance (11,5 secondaire) ·
  Prochain rendez-vous (11,5 atténué). Le numéro de dossier remonte sous le nom, comme la source.
- **Tableau** : en-tête `#f9fafb`, capitales 10,5/800, chasse 0,07 em, `12/14` de marge ;
  cellules `11px 14px` ; filets doux `#ecf1f4`.

### Écarts assumés et documentés

1. **AA d’abord.** `#06838f` (action de la source) mesure 4,52 sur blanc mais **4,16** sur la
   surface `#f4f7f8` : le dépôt garde `#057b86` (5,02 / 4,62). Le teal vif `#0aa3ae` n’est
   employé que comme chrome, jamais comme encre.
2. **Encres non portées** : `#63808f` (4,19) et `#8ca3ae` (2,24) — remplacées par `#5c6874`
   (5,70). Le sous-titre des cartes de chiffres, écrit en `text-faint` par la source, prend
   l’encre atténuée.
3. **Cibles tactiles** : la source descend à 34 px (boutons), 30 px (pagination) et 16 px
   (badges). Ici les contrôles restent à 40 px minimum ; les onglets gagnent 40 px de haut
   au lieu de 34.
4. **Pas de « nouveaux ce mois »** : la source tire ses chiffres de `date_creation` ; le modèle
   `Patient` du dépôt n’en a pas. Les quatre cartes restent dérivées du registre (total, actifs,
   mineurs, archivés).
5. **Ligne cliquable** : la source ouvre l’aperçu au clic sur la ligne ; ici l’ouverture reste un
   **bouton nommé dans la cellule Patient**, accessible au clavier et au lecteur d’écran, plutôt
   qu’une ligne `onClick` sans rôle.
6. **Échelle typographique du corps** : la source écrit en 12,5/13,5 px ; le dépôt garde
   `text-meta` 12 / `text-label` 13 / `text-body` 14 pour ses écrans, et n’emprunte les tailles
   exactes (10,5 · 13,5 · 24 · 26) qu’aux primitives portées.

```
npx tsc --noEmit                 → 0
npx tsc -p tsconfig.tools.json   → 0
npm test                         → 95/95 (garde-fou 14 aligné sur le rail #0b1d2e)
tools/design_system_test.ts      → OK (15 garde-fous)
npm run build                    → ✓ 10,7 s · / 480 kB · First Load 583 kB
CSS livré                        → .rounded-card · .rounded-surface · .rounded-t-card ·
                                   .hover\:bg-surface-raised · .text-text-secondary ·
                                   .to-primary-light · primary-xl (cerclage) · rail-active 0 (jeton)
```

## 20. Lot P8-a — la coque passe au rail latéral (livré, non poussé)

La référence n’a pas de navigation horizontale : `doctor/src/app/AppShell.jsx` monte un
`.layout-shell` (rangée, fond `--color-surface`, gouttière 16) avec un `.sidebar` de 260 px
dégradé `#0b1d2e` → `#122840`, rayon 16, `shadow-xl`, repliable à 68 px, et une colonne de
contenu `.main-content`. Le dépôt avait une barre horizontale en pilules dans un en-tête blanc.

### Ce qui a été porté

| Élément | Source | Porté |
|---|---|---|
| Coque | `.layout-shell` : `display:flex; flex-direction:row; gap:16; padding:16; height:100vh` | `flex h-[100dvh] bg-surface` ; le rail porte ses 15 px de marge |
| Rail | 260 px / 68 px, dégradé, rayon 16, `shadow-xl`, sticky | `w-[260px]` / `lg:w-[68px]`, `bg-gradient-to-b from-rail to-rail-light`, `rounded-surface`, `shadow-xl` |
| Marque | `.sidebar__brand` : pastille 32 px dégradé teal, nom 15/800 Manrope, accroche 10,5 capitales 0,1 em | idem, pastille reprise du logo du dépôt |
| Libellé de groupe | `.sidebar__nav-label` 10,5/800 capitales 0,1 em, blanc 55 % | « Cabinet » |
| Entrée | `.nav-item` 13,5 px, rayon 8, `9px 12px`, actif `#0aa3ae` plein + reflet, survol blanc 11 % | idem, `min-h-[40px]` (cible tactile du dépôt), badge de salle d’attente conservé |
| Pied | `.sidebar__footer` filet blanc 7 % | identité (initiales, nom, rôle) |
| Repli | 260 → 68 px animé | bouton chevron, préférence gardée dans `localStorage` |
| Mobile | `.mobile-topbar` 52 px, bouton 44 px | barre de 52 px, bouton 40 px, tiroir de 280 px + voile, fermeture par `Échap` |

L’en-tête du dépôt devient la barre de contenu de 52 px (`border-b`, `shadow-sm`) : il garde la
recherche patient, l’horloge, les notifications et le menu de compte, et perd sa marque et ses
pilules — la navigation vit désormais dans le rail.

### Écart assumé

La référence range le compte dans le pied du rail et n’a pas de barre de contenu sur desktop.
Ici les utilitaires (recherche, horloge, notifications, compte) restent dans une barre de 52 px
au-dessus de l’écran : ils sont déjà branchés sur l’état du cabinet (notifications, recherche,
changement d’utilisateur) et les déplacer dans le pied du rail aurait dupliqué cette logique.
La géométrie du rail, elle, est celle de la source.

```
npx tsc --noEmit                 → 0
npx tsc -p tsconfig.tools.json   → 0
npm test                         → 95/95
tools/design_system_test.ts      → OK (15 garde-fous)
npm run build                    → ✓ 11,2 s · / 482 kB · First Load 584 kB
```

## 21. Lot P8-b — les deux pages manquantes de la référence (livré, non poussé)

Le routeur de la source (`doctor/src/app/renderPage.jsx`) sert sept routes : `Patients`, `Dossier`,
`Visite`, `Utilisateurs`, `Parametres`, `MonEspace`, `ListesConsultation`. Le dépôt couvrait
`My patients`, `PatientRecord`, `ConsultationWindow`, `Team` et `Settings` — **deux pages
n’existaient pas** : « Mes listes de consultation » et « Mon espace ».

| Route de la source | Écran du dépôt | État |
|---|---|---|
| `Patients` | `PatientsSection` | couvert (P5, P7) |
| `Dossier` | `PatientRecord` | couvert |
| `Visite` | `ConsultationWindow` | couvert |
| `Utilisateurs` | `TeamSection` | couvert |
| `Parametres` | `SettingsSection` | couvert |
| `ListesConsultation` | **`ListsSection`** | **ajouté** |
| `MonEspace` | **`WorkspaceSection`** | **ajouté** |

### « Mes listes de consultation » (`components/ListsSection.tsx`)

Onglets dossier Motifs (1 046) / Diagnostics (979) sur le catalogue clinique **déjà importé**
(`REASON_CATALOG`, `DIAGNOSIS_CATALOG`) : quatre cartes de chiffres, recherche insensible aux
accents sur libellé, synonymes et code, filtres par groupe avec comptes, liste de lignes
(libellé 13/600, code en mono 10,5, pastille de groupe) et pagination par « Afficher 25 de plus ».

Écart assumé : la source permet de cocher ses entrées et les enregistre par API ; le dépôt n’a
pas d’action de réglage pour ce catalogue, donc **aucune case qui ne mènerait nulle part** — la
page est un explorateur, et le dit.

### « Mon espace » (`components/WorkspaceSection.tsx`)

Identité du compte connecté (initiales, nom complet, rôle, unité, n° d’ordre, courriel,
téléphone), autorisations **effectives** groupe par groupe (pastilles des permissions accordées,
compte `accordées/total`), raccourcis « Mon dossier » et « Paramètres du cabinet » selon les
droits. Les chiffres viennent de `PERMISSIONS` et de `can()` : aucune donnée inventée.

Écart assumé : la source y range « vos actes à facturer » et des préférences personnelles
enregistrées par API ; le dépôt n’a pas d’état de préférences, la page s’en tient à l’existant.

### Navigation

`dashboard.nav` passe de six à **huit** entrées, dans l’ordre de la référence : Agenda, Salle
d’attente, Mes patients, **Mes listes**, **Mon espace**, Équipe, Finances, Paramètres.
`NAV_LABELS` gagne les deux libellés, `SECTION_PERMISSION` ouvre « Mes listes » à `records.view`
et laisse « Mon espace » à tout compte connecté (comme la source), le rail porte leurs icônes.
Le test d’audit métier est aligné : huit sections, et un membre sans aucune permission atterrit
sur son espace personnel plutôt que sur l’écran vide.

```
npx tsc --noEmit                 → 0
npx tsc -p tsconfig.tools.json   → 0
npm test                         → 95/95
tools/design_system_test.ts      → OK (15 garde-fous)
npm run build                    → ✓ 12,0 s · / 484 kB · First Load 587 kB
```

## 22. Lot P9 — les primitives d’action prennent la forme de la source (livré, non poussé)

Jusqu’ici le dépôt arrondissait **toutes** ses actions en pastille (`rounded-full`). La source ne
fait pas cela : `doctor/src/index.css` `.ui-btn` est un rectangle à **rayon 8 px**, bordure 1 px
transparente, graisse 600, chasse 0,005 em, `active` qui descend d’un pixel, ombre
`0 1px 2px #055a6433` et survol `--color-primary-dark`. C’était l’écart de forme le plus visible
de toute l’application.

| Primitive | Avant | Après (recette de la source) |
|---|---|---|
| `PILL_BASE`, `PILL_TONE`, `PILL_PRIMARY_ON`, `PILL_PRIMARY`, `PILL_SECONDARY`, `PILL_DANGER`, `PILL_GHOST` | `rounded-full`, survol par `brightness-125`, `active:scale-[0.99]` | `rounded-field` (8 px), survol **`bg-primary-hover`** `#056d77`, ombre `0 1px 2px #055a6433` → `0 2px 8px #055a6442`, `active:translate-y-px`, chasse 0,005 em |
| `PILL_TONE.secondary` / `PILL_SECONDARY` | gris `bg-secondary` | **blanc + filet `--color-border`**, encre `#47606f`, survol `bg-surface` + filet fort + encre forte |
| `PILL_TONE.ghost` / `PILL_GHOST` | encre `#5c626b` | encre `#47606f`, survol `bg-surface-hover` + encre forte |
| `Button` (shadcn) | `rounded-card` 12, `text-sm` 16, anneau `ring-ring/50`, `h-9` | `rounded-field`, `text-label` 13, anneau teal `ring-primary/20`, `h-10` (cible tactile), ombre primaire |
| `Input` | filet `#75808f`, anneau `ring-ring/50` | filet `#dbe3e9`, focus `border-primary` + anneau teal 3 px |
| `Badge` | `text-xs` 16, graisse 500, `px-2 py-0.5` | `10,5 px / 700`, `px-[8px] py-[3px]`, chasse 0,03 em, filets par variante (`primary`, `line`) |
| `Pagination` | tuiles `24 px rounded-full` | tuiles **30 px `rounded-field`**, chiffres 12,5 tabulaires, actif teal plein — la géométrie de la source |

Ce qui **reste** en pastille, et pourquoi : les bascules segmentées (`PILL_TOGGLE`,
`PILL_SEGMENT` — la source a bien un `.tab-bar__item--pill` rond), les badges de compte, les
puces de statut et les filtres. Le disque est réservé aux étiquettes et aux filtres ; le
rectangle à 8 px aux **actions**, exactement la distinction de la source.

Écart maintenu : les hauteurs restent à 40 px (source 34 px, `--btn-h-md`), la cible tactile du
contrat l’emportant sur la copie au pixel.

```
npx tsc --noEmit                 → 0
npx tsc -p tsconfig.tools.json   → 0
npm test                         → 95/95
tools/design_system_test.ts      → OK (15 garde-fous)
npm run build                    → ✓ 11,0 s · / 484 kB · First Load 587 kB
CSS livré                        → .rounded-field · .bg-primary-hover · .border-line ·
                                   .text-text-secondary · .hover\:shadow-[0_2px_8px_…]
```
