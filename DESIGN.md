# Système de conception — SmartClinic

Ce document décrit les fondations présentes dans le prototype et les règles à appliquer aux nouvelles interfaces. Certaines vues historiques restent progressivement à harmoniser : les recommandations ne garantissent pas leur conformité automatique.

## Principes

- Interface entièrement en français : libellés explicites, dates et nombres localisés, messages d’erreur utiles et actions sans jargon technique.
- Contexte médical : ne jamais identifier une personne par sa photo ou sa couleur ; afficher le nom et, quand nécessaire, le numéro de dossier. Ne pas suggérer qu’une information absente est normale ou validée.
- Le produit est une démonstration : état en mémoire de session, permissions côté client, aucune donnée patient réelle ; aucune garantie de sécurité ou de persistance de production.
- Réutiliser les composants existants avant d’en créer ; préserver les parcours et les permissions. Les primitives shadcn/ui résident dans `components/ui` ; Lucide fournit les icônes et Framer Motion les animations discrètes.

## Couleurs

Les jetons effectifs sont définis dans `app/globals.css` (`@theme`).

| Rôle | Couleur | Usage |
| --- | --- | --- |
| Teal / primaire | `#057b86` (survol `#056d77`, doux `#e6f5f6`) | actions principales, focus, segment actif |
| Marine / chrome | `#10253b` | rail, en-têtes forts ; `text-navy` pour le texte fort |
| Blanc | `#ffffff` | surfaces principales |
| Fond application | `#f3f6f7` | fond autour des panneaux |
| Surface secondaire | `#f7f9fb` | cartes et zones secondaires |
| Gris doux | `#eef1f5`, `#f1f4f8` | fonds et contrôles secondaires |
| Texte secondaire | `#5c6874` | métadonnées et aide |
| Citron (en retrait) | `#aae009` | accent historique encore présent dans 17 classes ; à remplacer par `bg-primary-soft` (lot P6) |
| Succès | fond `#e6f5ee`, encre `#1b7a52` | état positif, texte lisible |
| Alerte douce | fond `#fcf2df`, filet `#c59e67`, encre `#8a5a12` | état à surveiller |
| Alerte | fond `#ffe3b0`, texte `#77480a` | état nécessitant attention |
| Erreur | jeton `--color-destructive` `#9b1c1c` (survol `--color-destructive-hover` `#7f1d1d`, fond `#fde2e1`) | actions destructives, erreurs de champ, bordures invalides — **un seul rouge pour un seul rôle** |
| Encre désactivée | `#c3cad4` | uniquement sur un contrôle `disabled` (exempté de contraste) ; jamais du texte lisible |
| Survol secondaire | `--color-secondary-hover` `#e6ebf2` | survol des contrôles gris ; ne plus recopier la valeur |
| Bordure de champ | `#75808f` | contours des champs |

Contrôler les contrastes réels selon le contexte (WCAG AA : texte normal 4,5:1, grand texte 3:1 ; éléments et focus généralement 3:1). Ne jamais communiquer un état uniquement par sa couleur.

## Typographie et espacement

- `font-display` : SF Pro Display ; `font-text` : SF Pro Text, avec repli Inter et polices système. Les licences et conditions d’utilisation des polices doivent être vérifiées avant diffusion (voir `README.md`). Arimo sert de repli métrique pour certains documents imprimés.
- **Échelle des rayons** (jetons, à employer au lieu de valeurs arbitraires) : champ `--radius-field` 8 px · tuile `--radius-tile` 7 px · carte `--radius-card` 10 px · section d'écran `--radius-surface` 12 px · fenêtre et popover `--radius-panel` 14 px · pastille et bouton d'action `rounded-full`. Règle de hiérarchie : **un champ est toujours moins arrondi que la surface qui le contient** (8 px dans une carte à 10–12 px), sinon la forme suggère une pastille et l'affordance de saisie se perd. Un champ de 14 px dans une carte de 10 px — la situation antérieure — inversait cette lecture.
- Hiérarchie courante : titre de section 17 px, titre de dialogue 16 px, contenu et contrôles 13–14 px, aide et métadonnées 12 px. Sur mobile, 16 px pour les champs de saisie évite le zoom automatique de certains navigateurs.
- Éviter les libellés essentiels tronqués et les corps inférieurs à 12 px. Favoriser une hauteur de ligne de 1,4–1,5 pour les textes descriptifs.
- Échelle pratique : 4, 8, 12, 16, 20 et 24 px. Gouttières des panneaux généralement 15–22 px, rayons de carte 9–12 px, boutons arrondis. Ajuster plutôt que forcer une grille si le contenu médical doit rester lisible.

## Composants

- **Boutons** : une seule primitive pour les écrans cliniques, `Pill` (`components/ui/pill.tsx`) : `variant` `primary` / `secondary` / `ghost` / `danger`, `size` `sm` 36 / `md` 40 / `lg` 48, arrondi complet, `clinical-touch` intégré. `Button` (`components/ui/button.tsx`) reste la primitive des surfaces `ui/*` (shadcn) et ne doit plus servir à composer une action clinique : deux langages de bouton dans un même écran étaient le premier défaut constaté. Pour migrer un `<button>` existant sans toucher à sa structure, employer les constantes `PILL_PRIMARY`, `PILL_SECONDARY`, `PILL_GHOST`, `PILL_DANGER` exportées par le même module : `className={PILL_SECONDARY}`. Une action principale disponible s’écrit `PILL_PRIMARY_ON`, la même action indisponible `PILL_PRIMARY_OFF` : elles remplacent la formule recopiée dans six écrans (`bg-navy text-[#f5fdff] hover:brightness-125 active:scale-[0.99]`) et son gris « qui a l’air cliquable ».
- **Pastilles de densité variable** (tabulateurs, filtres, puces de liste, boutons de barre d'outils) : composer `PILL_BASE` (arrondi, graisse, anneau de focus, survol, désactivation) + `PILL_TONE.<rôle>` + **la géométrie du site** (`px-[9px]`, `py-[5px]`, `text-meta`, `w-full`). Ne jamais recopier un invariant dans un écran : la densité appartient au site, le comportement appartient au système. Les tabulateurs segmentés emploient `PILL_SEGMENT` + `PILL_SEGMENT_ON` / `PILL_SEGMENT_OFF`.
- États survol, focus visible et désactivé distincts et obligatoires. Cible visée : au moins 40 px au pointeur et 44 × 44 px au tactile.
- **Tonalités disponibles** : `PILL_TONE.primary` (action principale), `secondary` (annuler/fermer), `ghost` (action tertiaire sur fond clair), `soft` (action tertiaire sur surface déjà teintée : pas de fond, encre douce), `outline` (action bordée sur blanc : le contour porte la forme, anneau unique `#dbe2ec` — dix valeurs d'anneau différentes coexistaient), `danger`. Une pastille sémantique (alerte, danger atténué, information) garde ses jetons de statut et ne se rabat pas sur `outline`.
- **Une seule action dominante par zone** : le bandeau d’un écran porte exactement une pastille `primary`. Quand une saisie est en attente, **reprendre prime sur créer** : « Reprendre la saisie » prend la tonalité primaire et « Nouvelle consultation » passe en `secondary` — l’ordre des actions ne dépend pas de l’ordre de création des boutons. Une bascule (filtre, méthode de paiement) n’est jamais une action principale : elle garde sa paire ON/OFF.
- **Bascules** : `PILL_TOGGLE` + `PILL_TOGGLE_ON` / `PILL_TOGGLE_OFF` pour un contrôle à deux états (filtres de barre d'outils, préférences). L'état doit **toujours** être doublé d'un `aria-pressed` ou d'un libellé : la couleur seule ne porte jamais l'information.
- **Règle tactile globale** : `@media (pointer: coarse), (any-pointer: coarse)` porte tout contrôle sans hauteur explicite (`:not([class*="h-["])`), sans dimension fixe et sans positionnement absolu à 44 px ; `any-pointer` couvre les portables tactiles de cabinet, que `pointer: coarse` seul ignore. `compact-touch` (32 px) est l'échappatoire documentée pour les puces de densité ; ne jamais élargir par `min-height` un élément calé sur une grille au pixel (créneaux d'agenda, pastilles d'icône).
- **Champs** : `FIELD` et `Field` dans `components/form.ts` et `components/Modal.tsx` ; libellé persistant, exemple non substitut du libellé, erreur associée avec `aria-describedby` et `aria-invalid`. Indiquer les champs obligatoires visuellement et sémantiquement.
- **Sélections** : Select shadcn/Radix pour une liste de choix simple lorsque pertinent ; pour les choix nécessitant une recherche, utiliser le sélecteur shadcn Popover + Command comme dans Traitement chronique. Préserver la recherche par libellé et identifiant, les choix personnalisés autorisés, les brouillons, les permissions et la navigation au clavier. Les recherches libres et la navigation rapide ne sont pas des sélecteurs. Contrôles segmentés pour peu de choix. Garder les options et leurs états lisibles.
- **Recherche** : `SearchField`, nom accessible, effacement explicite et résultats annoncés ; aucun accès aux données sans permission.
- **Modales** : `Modal`, titre associé, fermeture Escape, focus contenu et restitué ; contenu défilant et actions atteignables sur écran court. Les fenêtres comportant des données cliniques doivent conserver leur validation et leurs avertissements.
- **Cartes et statuts** : regroupement sémantique, texte complet autant que possible ; utiliser `Badge` avec un libellé en plus de la couleur. États vides et erreurs doivent expliquer l’action suivante.
- **Avatars** : `MemberAvatar` et `PatientAvatar` ; image recadrée ou initiales en repli. La liste utilise généralement 36 px, la fiche 44 px ; la photo ne remplace pas les identifiants. Un point vert sur l’avatar patient signifie « patient en salle d’attente » dans la session, pas « en ligne » : arrivée enregistrée et passage ni appelé, ni clôturé, ni retiré. Il utilise exclusivement l’identifiant patient, apparaît sur les avatars partagés aux profils autorisés à gérer la salle d’attente, et disparaît à l’appel ou au retrait ; un retour en attente le rétablit. Les dossiers homonymes ne sont jamais rapprochés par nom. Une légende visible dans la liste et un libellé accessible complètent la couleur. Ce statut est local, non persistant et ne prouve pas une présence physique réelle.
- **Icônes** : Lucide, habituellement 14–18 px dans les boutons et 16–20 px pour les actions seules ; icônes décoratives `aria-hidden`, commandes sans texte avec nom accessible. La zone interactive est plus grande que le pictogramme.
- **Pagination** : `Pagination`, récapitulatif, page courante et boutons nommés ; activer `touchFriendly` sur les parcours tactiles.
- **Mouvement** : `useSafeReducedMotion` évite les divergences serveur/client et respecte la préférence de mouvement réduit ; animations courtes sans masquer l’information ni bloquer l’action.
- **Notifications** : `Toasts`, texte français lisible et fermeture accessible ; ne pas laisser un message bloquer une action critique.

## Adaptation aux écrans

- Mobile dès 320 px : une colonne lorsque nécessaire, texte réinscriptible, actions tactiles suffisamment grandes, aucun débordement horizontal ; vérifier aussi les écrans peu hauts.
- Tablette : deux colonnes si le contenu reste lisible (notamment à partir de `sm` 640 px ou `md` 768 px selon la vue).
- Ordinateur : largeur bornée des dialogues et grilles à plusieurs colonnes ; ne pas étirer les lignes de texte inutilement.
- **Seuils de mise en page** : `md` 768 = tableau ↔ cartes ; **`lg` 1024 = passage à deux panneaux** pour les vues où la simultanéité est cliniquement utile — Consultation (formulaire + historique) et Agenda (rail de filtres + grille). `xl` 1280 est réservé au **troisième** panneau.
- **Salle d’attente** : deux couloirs dès `md` 768 (les deux files qui agissent sur la même queue), le panneau « Médecins et salles » en pleine largeur dessous ; **trois couloirs dès `lg` 1024**, largeur à laquelle une ligne de patient tient encore. Une ligne ne porte qu’**une** action pleine : « Arrivée » dans la file des attendus, « Appeler » dans la salle d’attente.
- **Bruit des créneaux libres** : une suite de créneaux libres contigus chez le même médecin s’affiche en **une plage** (`lib/agenda-free-runs.ts`) — un résumé, puis une pastille par heure. Aucune heure ne disparaît, aucun trou n’est absorbé, et une plage de moins de trois créneaux reste une ligne ordinaire. Un palier qui n'apparaît qu'à `xl` prive la tablette paysage (iPad 1024–1180) et l'ordinateur portable à 125 % de zoom, qui sont des configurations de cabinet réelles.
- Défilement visible ou découvrable, accessible au clavier ; ne pas multiplier les zones défilantes imbriquées sans nécessité. Tester aussi le zoom réel, qui ne se réduit pas à une simulation de largeur.

## Clavier et accessibilité

Ordre de tabulation logique, indicateur de focus contrasté ; Entrée/Espace activent les boutons, flèches naviguent dans les groupes radios, Échap ferme le menu ou la fenêtre appropriée. Au retour d’une fiche ou d’un dialogue, restituer le focus à l’action d’origine si elle existe. Associer libellés, erreurs et descriptions aux contrôles ; annoncer les modifications importantes sans annonces excessives. Tests automatisés axe et navigateurs utiles mais non substituts aux essais au lecteur d’écran, au zoom et sur appareils réels.

## Vérifications avant livraison

Tester les états vide, recherche, erreur, permissions, mouvement réduit et clavier ; contrôler au minimum les largeurs 320, 390, 768, 1024 et 1440 px ainsi que les hauteurs courtes. Tester les formulaires et impressions concernés, `npx tsc --noEmit`, `npm run build`, `git diff --check` et les tests de régression du parcours. Documenter les limites constatées plutôt que déclarer une conformité exhaustive non vérifiée.

## Référence détaillée des éléments d’interface

### Champs, formulaires et validation

- Utiliser les primitives shadcn `Input`, `Textarea`, `Checkbox` et les styles `FIELD`/`LABEL` lorsqu’ils conviennent ; les champs HTML natifs restent utilisés dans certaines vues. Un champ requis porte un astérisque, l’attribut `required` lorsque possible, et une validation explicite côté interface ainsi que dans le traitement des données.
- Les valeurs patient ne sont jamais déduites d’un avatar ou d’un nom. Pour l’inscription, le sexe est demandé explicitement ; les données historiques absentes ne sont pas inventées. Le numéro d’ordre est obligatoire pour les médecins lors de l’ajout ou de la modification de leur fiche.
- L’erreur explique la correction attendue, reste visible et est associée au champ ; après soumission invalide, amener le focus au premier champ erroné. Ne pas effacer silencieusement les caractères qui changent le sens d’une donnée médicale ou financière.
- En bureau, deux colonnes conviennent aux champs courts ; en mobile, une colonne. L’exemple d’un champ reste indicatif et ne doit pas faire croire qu’un domaine d’e-mail est imposé.

### Dialogues, fenêtres et panneaux

- `Modal` contient un titre et un sous-titre, une action de fermeture et, suivant le cas, un formulaire avec actions dans le pied. Par défaut, l’en-tête et le pied restent fixes dans la fenêtre ; seul le contenu central défile (`containedScroll`). La hauteur de la fenêtre est limitée à l’écran et le défilement du contenu est visible. Vérifier les listes et calendriers positionnés en portail, ainsi que les hauteurs courtes et les cas particuliers (`containedScroll={false}` uniquement si nécessaire et validé).
- Les actions secondaires comme « Fermer » ou « Annuler » précèdent l’action principale ; aligner le groupe à droite sur tablette et ordinateur, et empiler les boutons sur mobile sans réduire leur cible tactile. Les actions destructives distinctes conservent leur sens et leur ordre de confirmation. Pour une action destructive ou une fermeture avec modifications, formuler clairement la conséquence. Les éléments de contrôle doivent rester accessibles à 320 px et sur les écrans de faible hauteur ; l’utilisateur doit pouvoir fermer au clavier.
- Les fiches et consultations sont des vues de l’application, pas systématiquement des dialogues : utiliser les rôles et libellés qui correspondent à leur véritable comportement.

### Squelettes de chargement

- La primitive `components/ui/skeleton.tsx` reprend le composant Skeleton shadcn/ui (`data-slot="skeleton"`, `cn`, animation et forme personnalisables). `components/Skeleton.tsx` conserve les formes `line`, `circle` et `panel` en `#e9edf3`. Les formes sont décoratives (`aria-hidden`) ; leur conteneur annonce le chargement (`role="status"`, libellé explicite et `aria-busy`). Utiliser uniquement pendant une opération réellement en cours, notamment le chargement de l’application et du catalogue médicaments ; ne pas imposer de délai artificiel.
- Le mouvement est désactivé avec `motion-reduce:animate-none`. Ne pas utiliser un squelette pour masquer une erreur, un état vide ou une donnée clinique durablement indisponible.

### Toasts, confirmations et états

- `components/Toasts.tsx` présente un seul message de session à la fois en superposition en bas de l’écran, sans réserver d’espace ni déplacer le contenu. Le panneau sombre épouse le texte jusqu’à une largeur maximale de 480 px, avec icône d’information neutre, message aligné à gauche et commande de fermeture de 44 px ; il respecte la zone de sécurité mobile et ne déduit pas de niveau de gravité à partir du texte. Dans un dialogue `Modal`, un message produit par ce dialogue est superposé en bas de son contenu, au-dessus de ses actions. Un message ordinaire créé avant l’ouverture d’un autre dialogue ne migre pas dans celui-ci : il est masqué et son délai suspendu jusqu’à la fermeture du dialogue. Les messages persistants restent visibles ; les confirmations superposées suspendent l’expiration. Une région `status` annonce le texte sans déplacer le focus ; le message est refermable et sa région défilante est accessible au clavier. Le délai est suspendu au survol, au focus et lorsque l’onglet est masqué ; il redémarre à la reprise. Les erreurs bloquant l’impression d’images restent affichées jusqu’à fermeture. Une erreur de formulaire reste associée à son champ : un toast seul ne la remplace pas. Les messages successifs remplacent le précédent : ils ne constituent pas un journal ni une preuve de persistance.
- `Pagination` expose une navigation nommée, les pages et leurs états ; sur les vues tactiles, `touchFriendly` augmente les cibles. Les compteurs doivent correspondre aux filtres réellement appliqués.

### Badges, pastilles et chips

- `components/ui/badge.tsx` sert aux étiquettes compactes ; conserver un texte intelligible et ne pas s’appuyer exclusivement sur la couleur. Les allergies conservent leur distinction propre et leurs informations textuelles.
- `components/PathologyChip.tsx` partage les pastilles de pathologie du dossier et de la consultation : fond orange doux `#ffe3b0`, texte `#77480a`, 12 px, arrondi complet. Cette couleur n’établit ni gravité, ni validation, ni statut clinique à elle seule. Les règles d’affichage des pathologies actives ou de statut inconnu restent propres à chaque contexte.
- Les autres statuts (nouveau, suivi, surveillance, facturation) utilisent leurs libellés et couleurs sémantiques propres ; ne pas réutiliser automatiquement la couleur des pathologies pour une alerte allergique.

### Menus déroulants, sélection et recherche assistée

- `components/ui/select.tsx` encapsule Select Radix/shadcn ; déclencheur nommé, valeur courante, options visibles, navigation fléchée, sélection et fermeture au clavier. Les options tactiles visent 44 px. Il est utilisé notamment pour le tri de l’équipe, le sexe à l’inscription d’un patient et le type de réaction lors d’une correction ; des sélections natives subsistent ailleurs.
- `Combobox` est une recherche avec liste de suggestions, distincte d’un Select ; elle gère notamment le positionnement en portail et le clavier. Conserver la saisie, les résultats, les options personnalisées et l’état vide de manière explicite.
- Les menus d’actions et de profil s’ouvrent par une commande nommée, se ferment à Échap et au clic extérieur, et doivent restaurer le focus. Éviter de masquer du contenu encore atteignable au clavier : le Select Radix du tri d’équipe présente un signalement axe `aria-hidden-focus` sur l’arrière-plan pendant son ouverture, à examiner avec les technologies d’assistance avant de revendiquer une conformité complète.

### Inventaire et responsabilité

`Header` et `HeaderPatientSearch` portent la navigation horizontale ; `PatientAvatar` et `MemberAvatar` les images et initiales ; `Tooltip` les explications complémentaires ; `Tabs` les vues associées ; `Calendar`/`Popover` les calendriers adaptés. Les couleurs, tailles et espacements décrits ici sont une référence évolutive, non une preuve que chaque écran historique a déjà été harmonisé. Après toute modification d’une primitive partagée, vérifier ses usages dans Patients, Équipe, Paramètres, Agenda et Finances selon le périmètre touché.

### Allergies et antécédents

- Depuis `PatientHistoryWindow`, créer une allergie ou une pathologie dans les dialogues `AddAllergyDialog` et `AddPathologyDialog` ; elles sont accessibles depuis le menu « Actions du patient » du dossier. `ClinicalCorrectionDialog` sert uniquement à corriger les champs proposés, pas à attester d’un nouveau diagnostic ou d’une guérison.
- Une correction d’allergie conserve son identifiant, sa date et son auteur d’origine ; une correction de pathologie conserve les événements et leur ordre. Les autorisations `records.edit` restent requises et les doublons sont refusés. Les événements historiques de traitement restent visibles ; seules les actions de guérison et de réactivation produisent de nouveaux événements de statut.
- **Limite clinique importante :** les corrections écrasent les champs concernés dans l’état de démonstration, sans historique de correction ni journal durable. Ce comportement ne convient pas à un dossier médical de production ; une mise en production exige une correction traçable, horodatée et attribuée, validée côté serveur, et une politique clinique adaptée.
- Les dates et heures par défaut des événements utilisent les constantes de démonstration `APP_TODAY` et `APP_NOW`, pas une horloge clinique de production. Ne pas interpréter ces valeurs comme une attestation réelle.

### Choix des dates

- `DatePicker` combine `Calendar` et `Popover` shadcn/ui. Il est utilisé pour la naissance, la constatation d’une allergie et la date du diagnostic ; l’agenda conserve son choix de créneaux disponibles, qui ne doit pas être remplacé par une date libre.
- Le calendrier et ses noms accessibles sont en français ; sa position et sa hauteur restent bornées à l’écran, avec défilement si la hauteur disponible est insuffisante. Échap referme le calendrier avant le dialogue et rend le focus au champ.
- Dates locales sans conversion UTC. La naissance est limitée à la date locale actuelle ; les dates cliniques de démonstration sont limitées à `APP_TODAY`. Ne pas assimiler cette référence fixe à la date médicale réelle. Le champ de naissance est obligatoire.

### Infobulles et lisibilité des patients

Dans la liste « Mes patients », les cartes, leurs statuts et le bouton d’ajout ne déclenchent pas d’infobulle redondante : le nom, le numéro de dossier et le statut sont directement lisibles. Les détails de la fiche se replient sur plusieurs lignes plutôt que de dépendre du survol. Dans le dossier patient, les commandes ne déclenchent pas non plus d’infobulle ; les libellés et explications nécessaires restent accessibles. Les infobulles sont supprimées dans toute l’application ; les informations importantes doivent rester directement visibles ou accessibles par une commande explicite.

### Identifiant et vue des antécédents

Les codes de démonstration utilisent le préfixe `PAT-` (par exemple `PAT-2026-0182`) et les nouvelles inscriptions conservent une numérotation distincte. Le panneau « Historique » global a été retiré d’« Allergies et antécédents » ; les événements associés à chaque pathologie restent conservés et visibles dans sa fiche. L’historique général du dossier patient reste distinct.

### Audit du dossier patient

- Les identifiants techniques des nouveaux patients sont alloués à partir des dossiers présents et des identifiants de démonstration réservés ; un nouveau dossier ne doit jamais hériter d’allergies, de pathologies, de rendez-vous ou de factures d’un autre patient.
- L’identité dans l’en-tête se replie sur plusieurs lignes plutôt que de tronquer le nom ou le code patient. Les raccourcis cliniques retirés du résumé restent accessibles par « Actions du patient → Allergies et antécédents ».
- « Ma note » est consultable par son médecin, mais son édition requiert aussi l’autorisation de modification du dossier. En lecture seule, ce statut est indiqué. Les permissions du prototype restent vérifiées côté client et ne remplacent pas une autorisation serveur.

### Types de réaction et âge pédiatrique

- Les allergies et intolérances sont identifiées par leur libellé, pas par la couleur seule : allergie en rouge doux, intolérance en violet clair visible. La couleur distingue le type déclaré ; elle ne classe ni la gravité, ni le risque, qui dépendent notamment de la réaction documentée.
- Pour les âges courants, calculer depuis la date de naissance et la date locale de consultation de l’écran : jours avant un mois révolu, mois avant deux ans, puis années révolues. Si seule une valeur d’âge est connue, l’afficher comme telle ; une naissance future ou invalide ne produit pas d’âge inventé. Pour un document daté, utiliser sa date de référence ; les dates fixes de l’agenda de démonstration ne sont pas l’horloge réelle.

### Identification du membre connecté et modification du dossier

- Dans l’interface, quand un nom de membre peut être rattaché de façon certaine à l’identifiant du compte connecté, ajouter **« (Vous) » après son nom**, par exemple « Dr. Alexander Vance (Vous) ». Ne pas déduire cette identité par simple correspondance de noms ; ne pas modifier le nom enregistré ni les documents cliniques imprimés.
- Dans « Dossier patient », l’action « Modifier » des détails est réservée au profil disposant de `records.edit`. Le dialogue permet de corriger séparément le prénom et le nom, la naissance, le sexe, les coordonnées, le groupe sanguin et le médecin référent. Les sélections utilisent les composants partagés, la date reste non future, les champs sont validés et une éventuelle correspondance avec un autre dossier est signalée avant confirmation. Les champs facultatifs effacés restent vides, sans réapparition des valeurs initiales ; les données cliniques, l’identifiant et les rendez-vous ne sont pas écrasés. Les modifications ne persistent que pendant la session de démonstration.

- Lors de l’ajout d’un patient, le groupe sanguin et le médecin référent restent facultatifs et utilisent Select. Le groupe est initialement « Non renseigné ». Si le profil connecté est un médecin non archivé, il est présélectionné comme référent, modifiable ou effaçable ; pour les autres profils, aucun médecin n’est présélectionné. Seuls les médecins non archivés sont proposés. Les champs restent modifiables depuis les détails du dossier.

### Prévention des doublons patients

- Avant de créer un dossier, avertir si un dossier de la session possède le même nom complet après normalisation des espaces, accents et majuscules, ou le même numéro de téléphone après retrait des caractères non numériques (au moins sept chiffres). Afficher les correspondances avec leur code patient et date de naissance lorsqu’elle est connue ; déplacer le focus vers l’avertissement pour qu’il soit visible et annoncé sur mobile comme au clavier.
- Une correspondance n’est pas une preuve d’identité : laisser la possibilité d’annuler et vérifier, ou de confirmer explicitement « Créer quand même ». Toute modification du formulaire réinitialise cette confirmation. Cette recherche reste limitée aux dossiers présents dans le prototype ; elle ne détecte ni toutes les variantes de nom ou téléphone ni les dossiers hors session et ne remplace pas une vérification d’identité.

- Dans les dialogues, les listes Select s’affichent sur un fond opaque et contrasté, au-dessus du formulaire, alignées au champ et limitées à l’espace disponible dans la fenêtre. Les listes longues défilent ; les contrôles gardent le même fond lisible en thème clair ou sombre. Tester l’ouverture, Échap, le retour du focus et la sélection au clavier et au tactile.

- L’identité saisie dans les nouveaux dossiers conserve séparément prénom et nom, y compris les noms composés. Pour un ancien dossier qui ne contient qu’un nom complet, le formulaire propose une séparation modifiable sans demander de case de confirmation ; cette proposition ne constitue pas une identification certaine.
- Depuis le dossier patient, le dialogue d’un rendez-vous ne propose pas de lien vers ce même dossier ; depuis l’Agenda, l’accès au dossier reste disponible selon les permissions.

- Le résumé de préconsultation du dossier affiche les valeurs relevées avec leurs unités, sans plages de référence ni libellé « élevée ». Les valeurs hors plage apparaissent en rouge avec leur nombre ; « Voir la fiche » ouvre le détail.

### Champ Sexe du patient

- À la création et à la modification d’un dossier, les deux seules options proposées pour « Sexe » sont **Femme** et **Homme** ; le choix est obligatoire à la création. Une valeur historique différente éventuellement déjà enregistrée ne doit pas être convertie automatiquement : elle reste visible et conservée tant que l’utilisateur ne sélectionne pas une nouvelle option.

### Abandon de la création d’un patient

Si le formulaire a été modifié, sa fermeture ouvre une confirmation modale shadcn : « Continuer la saisie » conserve les champs, tandis que « Abandonner la création » ferme le formulaire sans créer de dossier. Échap revient à la saisie. Sans modification, la fermeture est immédiate. La confirmation native du navigateur reste nécessaire pour un rechargement ou un départ de la page.

### Préconsultation : effacement du brouillon

« Effacer les champs » demande une confirmation modale cohérente avec les autres actions destructives. L’annulation et Échap conservent la saisie ; la confirmation efface uniquement les constantes et la note du brouillon, sans modifier les versions déjà enregistrées. Les infobulles de la fiche de préconsultation sont supprimées ; les plages et les informations utiles restent visibles dans la fiche.

### Préconsultation : quitter une saisie modifiée

Une navigation interne qui abandonnerait des modifications non enregistrées ouvre une confirmation modale : « Continuer la saisie » ou Échap conserve le brouillon et « Abandonner les modifications » poursuit la navigation demandée. Les données déjà enregistrées ne sont pas effacées. Le navigateur conserve sa confirmation native pour un rechargement ou une fermeture de page.

### Arrivée sans rendez-vous

La salle d’attente ne propose plus l’ajout d’un patient sans rendez-vous ni sa modale. Les arrivées actuelles proviennent des rendez-vous de l’Agenda ; les éventuels passages existants ne sont pas effacés par la suppression de l’interface.

Le tableau de démonstration identifiant encore ses entrées par nom, il refuse les noms identiques et les patients déjà présents sur le tableau du jour ou dans la file, plutôt que de risquer de confondre deux dossiers ou de créer une double arrivée. Ce contrôle local ne remplace pas une gestion des identités et des rencontres par identifiants durables en production.

### Détails depuis la salle d’attente

Dans « À venir » et « Salle d’attente », le nom du patient ouvre une modale de détails opérationnels sans enregistrer d’arrivée ni appeler le patient. Les boutons d’arrivée et d’appel restent indépendants. Le dossier n’est proposé qu’avec l’autorisation de lecture et une identité non ambiguë ; la préconsultation n’est proposée que pour un patient en attente, si elle existe déjà ou si le membre peut la saisir. Les heures non connues ne sont pas présentées comme des mesures réelles.

### Dossier patient : lisibilité et rendez-vous

Les actions du dossier et les onglets Historique / Facturation visent au moins 40 px de hauteur au pointeur et 44 × 44 px au tactile. Les informations cliniques et les métadonnées de l’historique passent à la ligne plutôt que d’être tronquées. Les mesures signalées dans le résumé de préconsultation portent une icône avec un nom accessible en plus de la couleur ; le nombre de valeurs hors plage reste visible. Les plages adultes restent des repères de démonstration non validés, pas un diagnostic.

Le prochain rendez-vous est calculé à partir des réservations liées à l’identifiant patient et de la date et heure locales réelles. Dans l’historique, une réservation antérieure porte « Date passée · statut non suivi » : cela ne signifie ni que le patient est venu ni que la consultation a eu lieu. Les données de démonstration sont datées et ne prouvent pas le déroulement des soins ; aucun nouveau lien automatique entre agenda et salle d’attente n’est créé.

Dans le dossier patient, l’historique et la facturation s’étendent dans le défilement principal de la fiche plutôt que d’ajouter une liste verticale défilante imbriquée. Un rendez-vous à date passée et au statut non suivi utilise un badge gris neutre ; le vert reste réservé aux réservations à venir, sans inférer le déroulement des soins.

### Dialogues du dossier patient

La croix et les actions des dialogues visent 40 px au pointeur et 44 × 44 px au tactile. Les actions de fermeture précèdent l’action principale, alignées à droite sur ordinateur et empilées sur mobile. Leur en-tête et leur pied restent fixes lorsque le contenu défile. Le focus reste dans le dialogue et revient à l’action d’origine à la fermeture.

La modification des détails, la note, la photo, le choix d’un nouveau rendez-vous et la préparation d’une consultation demandent confirmation avant d’abandonner un brouillon modifié. « Continuer la saisie » conserve les champs, y compris les recherches inachevées ; « Abandonner les modifications » ferme sans enregistrer. Les rechargements ou fermetures de page nécessitent la confirmation native du navigateur.

Le résumé de préconsultation dans la fenêtre de nouvelle consultation utilise les mêmes unités et indicateurs accessibles non uniquement colorés que le dossier ; les plages adultes de démonstration ne constituent pas un avis médical. Dans toutes ces surfaces, afficher « (Vous) » après le nom du membre connecté.

### Traitement chronique — durée ou quantité

**Règle pour toutes les prescriptions :** faire toujours précéder la durée de « Qsp », par exemple « Qsp 3 mois » ou « Qsp 7 jours ». Ne pas ajouter ce préfixe à une quantité de conditionnements et ne pas le répéter s’il est déjà présent.

La prescription d’une ligne utilise soit une durée (jours ou mois), soit une quantité de conditionnements du médicament. Changer de mode efface la valeur saisie afin d’éviter toute conversion implicite. Si le conditionnement d’une ligne historique est inconnu, la quantité reste indisponible et une explication invite à utiliser une durée ; les valeurs historiques non reconnues restent visibles sans conversion automatique. Les modifications et leur historique restent limités à la session de démonstration, sans journal durable.
Les confirmations de modification, d’arrêt et de reprise conservent en-tête et actions fixes, avec actions empilées sur mobile et cibles tactiles adaptées. Dans le traitement, le contenu défilant réserve de l’espace pour les messages temporaires ; ceux-ci sont fermés avant l’ouverture d’une confirmation afin de ne pas masquer ses contrôles. Les actions de traitement exigent les permissions de lecture du dossier et de prescription ainsi qu’un médecin connecté dans cette démonstration côté client.

Dans « Traitement chronique », le médicament est choisi dans un combobox recherchable shadcn (Popover et Command) : recherche insensible aux accents, état vide explicite et sélection au clavier. L’unité de durée utilise le Select shadcn, y compris lors de la modification et de la reprise. La recherche ne crée pas de médicament ; changer de médicament après une quantité efface cette quantité pour éviter de conserver un conditionnement inadapté.
Le sélecteur du traitement chronique propose uniquement les produits actifs selon le fichier de médicaments ; les anciens médicaments et protocoles personnels non reliés à un identifiant actif ne sont pas proposés pour une nouvelle prescription. Une quantité dont le conditionnement n’est pas connu n’est pas convertie. Changer de médicament efface les consignes précédentes et l’indique. Aucune infobulle n’est utilisée dans cette page.

### Correction d’une ligne de traitement saisie par erreur
« Retirer une saisie erronée » est distinct d’un arrêt clinique. Avant enregistrement, la ligne est simplement retirée du brouillon. Après enregistrement, une confirmation signale la ligne entière comme erronée, la retire des traitements actifs ou arrêtés et conserve ses événements avec une mention explicite dans l’historique ; le médecin connecté et une précision facultative sont associés à la correction. Une nouvelle ligne du même médicament reste possible. Les noms historiques connus sont conservés en instantané lorsque leur auteur ne figure plus dans l’équipe, sans attribuer une action à un autre médecin. Ces traces restent en mémoire de démonstration, sans journal durable.

### Allergies et antécédents — sécurité des actions
Dans cette page, le contenu défile au clavier. Les brouillons d’ajout ou de correction non enregistrés demandent confirmation avant abandon. Le retrait d’une allergie ou intolérance, la guérison et la réactivation nécessitent une confirmation explicite ; retirer ne signifie pas que l’allergie a disparu. Les événements de traitement déjà présents restent visibles, sans action de consignation. Les dates et auteurs manquants ne sont pas inventés. Ces protections et événements ne constituent pas un journal durable : le prototype conserve uniquement les modifications en mémoire pendant la session.

### Impression du bilan biologique

Le bilan biologique imprimé utilise les mêmes images d’en-tête et de pied de page que l’ordonnance, y compris les images personnalisées des paramètres et le choix couleur ou niveaux de gris. Le format est A5 ; sur un bilan de plusieurs pages, les images sont répétées et une zone de contenu est réservée pour éviter leur recouvrement. Les images doivent être chargées avant l’impression ; en cas d’échec, informer l’utilisateur plutôt que produire silencieusement un document incomplet. Les informations cliniques et l’identité du patient restent lisibles et distinctes des images.

### Actes médicaux et facturation de consultation

Chaque médecin connecté gère ses propres actes et tarifs en dinars entiers dans « Mon profil → Actes et tarifs ». Les catalogues des médecins de démonstration peuvent contenir des actes et tarifs fictifs clairement identifiés comme non officiels et à vérifier ; ils ne constituent pas une grille tarifaire réelle. L’ajout et la modification exigent un nom unique et un tarif explicite ; le retrait demande confirmation. Le catalogue est limité à la session de démonstration et ne constitue pas une nomenclature officielle.

Dans l’onglet Facturation, un utilisateur autorisé sélectionne les actes du médecin de la consultation et vérifie quantités et tarifs. Le total est calculé sans modification manuelle tant que des actes sont sélectionnés ; sans acte, le montant manuel demeure disponible. Une facture conserve une copie du nom, du tarif unitaire et de la quantité au moment de sa création : les changements ultérieurs du catalogue ne modifient pas les factures existantes. Le total de la facture doit être positif ; un acte à tarif nul peut être associé à d’autres actes. Les permissions, montants et tarifs sont aussi vérifiés dans le reducer de démonstration, sans remplacer une autorisation côté serveur ou une facturation réelle.

### Catalogue clinique de démonstration

Les motifs et diagnostics restent deux listes distinctes (`lib/clinical-catalog.ts`). Le catalogue local `demo-4` est incomplet et non officiel : les codes historiques ne sont pas un référentiel CIM vérifié et ne doivent pas être interprétés comme tel. Les termes personnels du médecin sont proposés d’abord, puis les termes associés à sa spécialité et enfin le reste du catalogue ; une spécialité inconnue ne masque aucun résultat. Une recherche peut utiliser les synonymes disponibles, le libellé ou le code. Les termes personnels restent dans leurs listes existantes et ne sont pas ajoutés au catalogue commun. Le choix d’un motif ne crée aucun diagnostic. Les consultations et modèles existants continuent de stocker leurs valeurs historiques ; les diagnostics ajoutés localement utilisent un identifiant interne stable `local-dx:` sans code médical ; les diagnostics historiques conservent leur code existant. La version du catalogue n’est pas stockée avec ces sélections. Avant toute utilisation clinique réelle ou revendication d’exhaustivité, choisir et importer un référentiel autorisé, versionné et validé, prévoir la migration des données et le contrôle d’accès côté serveur.

Le catalogue `demo-2` enrichit les motifs de démonstration et ajoute quelques diagnostics codés courants. Ces termes restent à vérifier et ne sont pas un import officiel : les libellés, synonymes, associations et codes nécessitent une validation clinique et une revue de licence avant usage réel. Les anciens codes ne changent pas.

Le catalogue `demo-3` ajoute des motifs de consultation et quelques diagnostics de démonstration, ainsi que des filtres ORL, gynécologie, pédiatrie et urologie. Les anciens libellés et codes sont conservés ; l’extension ne constitue ni une liste exhaustive ni un référentiel officiel ou validé.

Le catalogue `demo-4` complète la sélection de démonstration sans remplacer ni valider un référentiel officiel. La recherche multi-termes et la pagination facilitent la consultation ; aucune sélection clinique n’est créée par le catalogue.

### Catalogue des analyses biologiques
Le CSV utilisateur `catalogue-analyses-import.csv` est la source actuelle du catalogue : 398 analyses, 20 catégories et dix champs conservés, dont l’unité et le type de résultat. La conversion reproductible est `python3 tools/import_lab_catalog.py`. Le fichier v3 antérieur est supersédé et ne sert plus de source au catalogue. Recherche, catégories et export proviennent de ces données ; l’export complet inclut toutes les analyses et protège contre les formules de tableur. L’entrée AN0215 est affichée comme les autres analyses à la demande de l’utilisateur ; sa note source reste conservée dans les données et l’export, sans être affichée comme consigne obsolète. La pagination utilise le réglage commun et revient à la première page lorsque la recherche ou la catégorie change.

Le catalogue n’est pas validé cliniquement ; les identifiants et abréviations ne sont pas des codes officiels. Confirmer chaque analyse, sa disponibilité et le jeûne avec le laboratoire : « À confirmer » n’est pas interprété comme une absence de jeûne. Aucune attribution Pasteur, disponibilité, équivalence ni composition de bilan n’est déduite. Les demandes, résultats et modèles historiques restent inchangés ; les modèles contenant des libellés absents ne peuvent pas être appliqués sans révision. Les sélections préexistantes hors catalogue restent visibles avec avertissement, sans conversion.

Les motifs et diagnostics supplémentaires de démonstration sont définis dans `lib/clinical-catalog-extra.ts` et partagés avec les consultations et modèles. Les diagnostics locaux n’ont pas de code CIM ; les libellés et les associations aux spécialités exigent une validation clinique. MedlinePlus constitue un repère général de thèmes, pas une validation des entrées locales.

Le référentiel des médicaments du profil présente en lecture seule les données fournies dans `product.csv`. Les médicaments personnels de session n’y figurent pas. Ce fichier n’est pas un référentiel officiel vérifié : noms, dosages, conditionnements, autorisation et disponibilité restent à vérifier. La recherche et la pagination utilisent les composants communs et le réglage de lignes par page.

Le fichier fourni `product.csv` est consultable en lecture seule dans le référentiel des médicaments, utilisé comme source de recherche en ordonnance. La copie structurée `public/data/medicaments-product.json` conserve les champs et identifiants des seuls produits marqués actifs dans le fichier fourni. Sa provenance, sa date et les valeurs de statut et de dates ne sont pas vérifiées ; aucune disponibilité ou autorisation actuelle n’est déduite. Seules les lignes marquées « actif » dans le fichier sont proposées à la sélection ; ce statut ne constitue pas un feu vert à la prescription et chaque produit nécessite une vérification manuelle. Aucun champ n’est automatiquement converti en posologie ou conditionnement d’ordonnance.

Les ordonnances et traitements chroniques fictifs initiaux utilisent des instantanés explicitement liés aux identifiants du fichier utilisateur (`lib/demo-medicine-products.ts`). Ces exemples restent fictifs et ne valident ni les produits ni leurs posologies. Leur remplacement ne migre ni ne réécrit les ordonnances, modèles ou événements créés pendant la session ; aucune substitution automatique n’est effectuée sur les données existantes.


Le catalogue clinique comprend aussi les ajouts du tableur utilisateur `catalogue-clinique-enrichi-et-specialites-algerie.xlsx` (SHA-256 `e934d12a5f5c61f315b4860033485898f31300dcf2fa9d271cfc216a04c020a4`), conservés dans `data/clinical-catalog-drive.json`. Les identifiants antérieurs restent inchangés ; les nouveaux diagnostics ont un identifiant interne distinct, même lorsque le fichier propose un code historique. Ces codes saisis de mémoire ne sont pas vérifiés et ne doivent servir ni à la facturation ni au codage officiel. Les spécialités originales du fichier sont affichées ; seules les correspondances reconnues alimentent les filtres indicatifs. Le tableur cite un planning DEMS local : il ne démontre ni une nomenclature nationale exhaustive ni la disponibilité des spécialités.

Le filtre du catalogue clinique présente exclusivement les 38 spécialités DEMS médicales et chirurgicales demandées (28 médicales et 10 chirurgicales). Les autres libellés et les données historiques restent conservés en interne, sans figurer dans les filtres ou les spécialités affichées par le catalogue. Les entrées sans correspondance restent accessibles sans filtre. Les liens avec les entrées sont indicatifs ; les surspécialités sans correspondance explicite ne récupèrent pas automatiquement les données de leur discipline générale. Le planning de Sidi Bel-Abbès 2025/2026 ne prouve ni l’exhaustivité nationale ni une disponibilité locale. Les identifiants des médecins et préférences préexistants ne sont pas modifiés.


### Classification des rendez-vous
Le type (non renseigné, première consultation, suivi, renouvellement, résultats, acte ou autre) et la priorité normale ou urgente sont des repères administratifs distincts du motif clinique et du triage. Ils ne modifient ni l’ordre de la salle d’attente ni la durée des créneaux. Les anciens rendez-vous restent non renseignés et à priorité normale ; les modifications, déplacements et changements de médecin conservent ces informations. Les données de cette démonstration restent en session, sans notification.

Dans les fiches de réservation, les champs « Type de rendez-vous » et « Priorité » utilisent le `Combobox` recherchable shadcn/ui partagé avec le motif de consultation, avec focus accessible et Échap qui ferme la liste avant le dialogue. Le type reste « Non renseigné » par défaut : l'absence de consultation dans un dossier de démonstration ne prouve pas une première consultation.

Dans la fiche de réservation de l’agenda, la liste des patients est visible dès l’ouverture du sélecteur, sans présélection automatique ; la recherche par nom ou numéro de dossier reste disponible et la sélection doit être explicite.

Dans l’Agenda, le filtre par type utilise également le `Combobox` recherchable partagé ; les créneaux libres restent visibles et les rendez-vous masqués par le filtre restent réservés.

### Disponibilité des actions de formulaire

L’action principale d’un formulaire ou d’une modale est désactivée tant que les champs minimaux nécessaires ne sont pas renseignés et valides. Les champs facultatifs restent facultatifs, mais leur valeur doit être valide si elle est fournie. Expliquer à proximité les éléments à compléter ou corriger, y compris les doublons et autres contraintes, et préserver la validation à la soumission ainsi que les contrôles de droits. Les confirmations sans saisie obligatoire ne doivent pas être bloquées par cette règle.


Dans l’Agenda, les sélecteurs Jour/Semaine et médecin sont des groupes segmentés sur fond clair, avec option active bleu marine, icônes discrètes et état accessible. Les noms de médecins restent sur une ligne ; le groupe défile horizontalement si nécessaire. Le filtre par type reste un sélecteur recherchable distinct.

En salle d’attente, la recherche conserve son champ libre et adopte le même fond arrondi que le filtre segmenté des médecins. Celui-ci reprend le style de l’Agenda, défile horizontalement si nécessaire et conserve les mêmes règles de filtrage ; l’appel du prochain patient continue d’utiliser toute la file.

Depuis la réservation d’un créneau dans l’Agenda, les membres autorisés à enregistrer les patients peuvent créer un dossier depuis le champ Patient. Le formulaire de création existant conserve son contrôle des doublons et les protections d’abandon ; le brouillon du rendez-vous est conservé. À la création, le nouveau patient est sélectionné au retour, mais la réservation reste une action explicite distincte. À l’annulation, la sélection précédente est conservée. Aucune notification patient n’est envoyée.

### Agenda : règles de démonstration

L’Agenda utilise la date et l’heure locales réelles. La vue Jour affiche la date sélectionnée, initialement aujourd’hui ; un calendrier, les boutons précédent et suivant et le retour à aujourd’hui permettent de naviguer, ainsi que par semaine. Les données historiques gardent leurs dates d’origine. Les créneaux de démonstration sont générés selon les jours travaillés, horaires et durée propres à chaque médecin, limités aux horaires du cabinet. Sans réglage individuel enregistré, les horaires et la durée du cabinet servent de valeur par défaut. Leur absence ne prouve pas une indisponibilité réelle ; aucune synchronisation ni persistance. La bande de prochain créneau a été retirée. Pour une nouvelle réservation, un déplacement ou une réaffectation, vérifier la durée entière dans les horaires du cabinet et les chevauchements du patient et du médecin ; la même validation est utilisée depuis l’Agenda et le dossier, puis contrôlée dans le contexte. Une durée est conservée sur les nouvelles réservations et pour les données de démonstration initiales. Les créneaux libres antérieurs à l’heure locale ne peuvent pas être réservés, mais les anciens rendez-vous restent consultables. La liste des patients et le dossier calculent le prochain rendez-vous selon la même heure locale. La création d’un patient ne réserve pas automatiquement. Les réservations historiques ne sont pas supprimées en cas de changement d’horaires. La génération exclut les jours non travaillés, les médecins archivés et les créneaux qui dépassent les horaires autorisés. Les réservations préexistantes et leur durée restent conservées même si les paramètres changent. Le dossier propose les créneaux des 30 prochains jours ; les créneaux générés sont attribués au médecin pour lequel ils ont été calculés. Les données restent en mémoire de session ; aucune base de données n’est créée.

L’Agenda conserve le filtre par type et propose une recherche par nom ou numéro de dossier, insensible à la casse et aux accents. Elle s’applique à la période visible et se combine avec les filtres médecin et type. Pendant la recherche, seuls les rendez-vous correspondants sont affichés, les créneaux libres sont masqués et les rendez-vous non affichés restent réservés. Un message et un compteur indiquent les résultats ; l’effacement rétablit la vue sans recherche.

Dans le filtre médecin de l’Agenda, chaque médecin est identifié par son avatar partagé (photo ou initiales en l’absence de photo), décoratif puisque son nom reste visible. L’option « Tous les médecins » conserve son icône de groupe.

Dans la grille hebdomadaire de l’Agenda, les rendez-vous et créneaux n’affichent pas d’infobulle au survol ni au focus. Leur libellé accessible conserve les informations utiles et l’activation ouvre la fiche habituelle.

### États vides partagés

Utiliser les primitives `Empty` de shadcn/ui via `EmptyState` pour les zones de contenu vides : `search` pour les résultats filtrés, `empty` pour l’absence de données et `error` pour une indisponibilité réelle. Donner un titre explicite et une description propre au contexte ; ne jamais présenter une erreur comme une absence de données ni inférer de conclusion clinique. Proposer une action uniquement si elle est pertinente et autorisée, en précisant les filtres qu’elle modifie. Les listes compactes de sélection et les avertissements cliniques conservent leur présentation adaptée. Le mode compact convient aux panneaux étroits. Les icônes sont décoratives, l’état est annoncé poliment (erreur en alerte), les actions restent accessibles au clavier et le texte doit pouvoir revenir à la ligne sur mobile.

### Suivi des rendez-vous (démonstration)

Dans le détail d’un rendez-vous, placer les informations de suivi dans une section repliable : créateur et date de création, puis auteur, date et champs concernés par la dernière modification connue. Les rendez-vous du jeu historique de démonstration affichent un auteur et une date explicitement fictifs. Les rendez-vous exemples générés automatiquement sont attribués à la génération automatique, pas à un utilisateur. Les autres enregistrements sans provenance affichent « Auteur d’origine non renseigné » ; les actions réellement effectuées pendant la session indiquent le profil utilisé et l’heure locale. Les indications restent limitées à la session et à la dernière modification, sans prétendre constituer un historique complet. Les annulations futures sont conservées en mémoire dans le dossier patient pendant la session. Le profil sélectionné et l’heure locale ne sont pas une identité vérifiée ni un horodatage fiable. Une utilisation réelle exige un journal d’audit durable côté serveur, des identités authentifiées, des permissions et une conservation adaptées, sans écrasement des données cliniques.


### Conservation et arrivée depuis l’Agenda

Les rendez-vous passés sont en lecture seule : ne pas les déplacer, les annuler ou modifier leur classification sans procédure de correction tracée. Une annulation future libère le créneau mais garde une entrée « Annulé · session » dans le dossier ; ce n’est pas une conservation durable. Après enregistrement d’une arrivée issue de l’Agenda, verrouiller les modifications du rendez-vous pour éviter une divergence avec la file. La liste « À venir » de la salle d’attente provient uniquement des rendez-vous du jour dans l’Agenda ; les anciennes visites de démonstration ne sont pas présentées comme des rendez-vous courants. À l’ouverture et au changement de date locale, des exemples identifiés sont ajoutés aux créneaux disponibles si les horaires le permettent, sans déplacer les historiques ni recréer une annulation le même jour. Les arrivées sont liées au créneau et au dossier. Tant que l’appel et la file utilisent les noms, refuser les homonymes et les doublons plutôt que fusionner des personnes. La consultation et la gestion des rendez-vous exigent les permissions Agenda correspondantes ; les informations cliniques ne sont pas montrées sans accès au dossier.

### Absences et indisponibilités des médecins

Dans Mon profil → Horaires de travail, le médecin enregistre ses indisponibilités de session avec dates locales inclusives, journée entière ou plage horaire répétée chaque jour de la période ; la fin horaire est exclusive, sans plage de nuit. Le motif facultatif n’est présenté que dans son profil, jamais dans l’Agenda ni la salle d’attente. L’interface annonce avant l’enregistrement le nombre de rendez-vous existants concernés ; une période active qui chevauche une autre est refusée. Seul le médecin concerné peut ajouter ou annuler ses indisponibilités, et la consultation de l’Agenda est requise pour vérifier l’impact.

Les créneaux libres qui chevauchent une indisponibilité ne sont pas proposés, y compris depuis le dossier patient. Les réservations existantes et leurs durées restent inchangées et sont signalées à vérifier. Les patients déjà attendus ou arrivés ne disparaissent pas ; l’appel vers un médecin actuellement indisponible est bloqué jusqu’à la fin ou l’annulation de son indisponibilité. Aucun déplacement, annulation ou message patient n’est automatique. Ces données sont locales à la session de démonstration, et ne constituent ni un planning synchronisé ni une disponibilité garantie.

Dans la salle d’attente, le réglage des annonces vocales se trouve dans l’en-tête, avec son état accessible et le son coupé par défaut. La bande récapitulative inférieure est supprimée ; l’appel du prochain patient reste dans l’en-tête du panneau de la file lorsqu’elle contient des patients et respecte les mêmes permissions et disponibilités.

### Passages en salle d’attente (démonstration)

Chaque arrivée possède un identifiant de passage et un identifiant patient ; les noms affichés viennent du dossier courant. Les homonymes ne sont pas fusionnés. Une seule prise en charge active est autorisée par patient, mais un autre rendez-vous du jour peut être enregistré une fois le passage précédent terminé. Une consultation démarrée pour le patient et le médecin du passage appelé est liée à ce passage : sa clôture met aussi fin à ce passage. Une consultation sans lien ne clôture pas arbitrairement la file.

Une arrivée non appelée peut être retirée individuellement après confirmation, sans annuler le rendez-vous ni déclarer le patient pris en charge. La correction reste en mémoire de session ; le rendez-vous redevient attendu. La réinitialisation globale n’est plus proposée dans la page et le reducer refuse toute réinitialisation pendant un passage ou une consultation active. Les passages clôturés, y compris sans rendez-vous, figurent dans « Récemment sortis », en ordre inverse d’arrivée ; il ne s’agit pas d’un ordre de sortie mesuré.

La priorité urgente est visible mais ne modifie pas automatiquement l’ordre d’appel : elle ne remplace pas un triage clinique. L’appel global porte sur toute la file même si un filtre masque des patients, comme indiqué sur l’écran. Dans cette session, les libellés de salles identiques après normalisation représentent une même salle : un appel ou une consultation y bloque les autres, et l’attribution d’un médecin occupé ne peut pas être modifiée. Les horaires ne sont pas vérifiés par les cartes. Les libellés différents ne garantissent pas des salles physiques différentes. Le son reste désactivé par défaut ; lorsqu’il est activé, l’annonce utilise le nom complet du patient et la salle (ou l’accueil). Un avertissement signale que le nom sera audible par les personnes présentes. Le numéro de passage interne demeure stable après remise en attente. Signaler une indisponibilité de l’API vocale sans prétendre que le patient a entendu l’annonce. Identité, droits et traces restent exclusivement côté client et en mémoire : aucun audit fiable ni synchronisation multi-postes.

Après un appel, « Remettre en attente » demande confirmation et conserve le numéro et la position initiale ; cette correction est refusée dès qu’une consultation associée a commencé, ainsi que si le patient a une consultation active. La salle est alors libérée pour les autres appels. Les traces et numéros restent propres à la session ; ils ne constituent pas un historique d’audit.

### Consultations, documents et traitements de démonstration

Les ordonnances historiques du jeu fictif portent un identifiant explicite de consultation dans le même dossier patient ; les consultations et ordonnances restent consultables l’une depuis l’autre dans l’historique. Pour les trois exemples d’ordonnances initialement rangés comme documents, des consultations fictives minimales et identifiées sont ajoutées au jeu de démonstration : le motif, l’examen, les diagnostics et l’heure de consultation sont non renseignés ; l’auteur du document reste un instantané, sans rattachement supposé à un compte. Il s’agit d’une convention du jeu fictif, pas d’une reconstitution d’événements réels. Les prescriptions et demandes de bilan produites en consultation de session restent dans cette consultation. Les résultats reçus et documents dont l’origine est inconnue ne sont pas reliés artificiellement.

Le traitement chronique est attaché au patient et à ses événements, pas à une consultation unique. Il a son propre filtre d’historique et n’est pas nommé ou compté comme ordonnance ; ses lignes peuvent être reprises volontairement dans une ordonnance de consultation. Les données déjà créées en session ne sont ni réécrites ni associées par rapprochement de dates. Toutes ces données sont fictives ou conservées uniquement en mémoire de session.

### Indication commune des champs obligatoires

Dans tous les formulaires, un astérisque après le libellé indique un champ nécessaire à l’action ; une légende l’explique dans chaque formulaire concerné. Les champs facultatifs ne portent pas d’astérisque et peuvent porter « facultatif » lorsque cela aide. Un champ prérempli mais obligatoire reste marqué ; une valeur facultative fournie doit être valide. Utiliser `required` sur les contrôles natifs ou `aria-required` sur les composants compatibles, et une description accessible pour les sélecteurs de date à bouton. Une condition métier change le caractère obligatoire et l’indication ensemble ; ne jamais déduire automatiquement qu’un champ est obligatoire de sa couleur ou de son emplacement. Les messages, l’état désactivé et les contrôles à la soumission restent cohérents. Les composants partagés `Field` et `Combobox` exposent la propriété `required` pour cette convention ; les anciens formulaires non migrés doivent être vérifiés individuellement.

### QR code patient — recommandation, non implémentée

Un QR code peut faciliter l’ouverture du bon dossier, mais ne doit jamais contenir de données médicales ni donner un accès autonome au dossier. Pour une solution réelle, utiliser un identifiant opaque et révocable, sans nom ni numéro de dossier en clair ; le scan conduit à l’application, où une authentification et une vérification serveur des droits sur le dossier sont obligatoires. Vérifier le patient affiché avant toute action, prévoir expiration ou révocation, journalisation d’accès et politique de conservation, et éviter d’exposer le code dans les journaux, l’historique ou les services tiers. Une perte, une copie ou une réémission du code doit pouvoir être gérée. Le QR ne prouve ni l’identité de la personne qui présente le code ni son consentement ; prévoir une recherche manuelle alternative. Ne pas créer de lien de production ni présenter un code comme sécurisé sans architecture serveur et validation de sécurité appropriées. Dans le prototype actuel, un éventuel code éphémère ne fonctionnerait qu’avec l’état de la même session et ne permettrait pas à un autre appareil d’accéder aux données locales.

La rubrique dédiée aux antécédents gynécologiques et obstétricaux a été retirée de l’interface et ne permet plus de nouvelles saisies. La structure des données déjà présentes en mémoire reste conservée sans être affichée ; aucune migration ni suppression de données n’est effectuée. Comme avant, les données de démonstration ne survivent pas au rechargement.

### Patient appelé vers le médecin — démonstration

Le patient appelé et ses actions apparaissent en priorité dans le tiroir de notifications, accessible depuis la cloche. Un indicateur sur la cloche signale une arrivée à confirmer. Cet indicateur discret, accessible depuis les pages de la session, concerne uniquement le médecin affecté et exige les permissions de file et de lecture du dossier. Il indique le patient appelé et, si connu, le profil et l’heure de l’appel. L’appel réserve la salle mais ne prouve pas l’arrivée : le médecin confirme explicitement l’arrivée en salle et ouvre alors le dossier associé en une seule action, puis démarre lui-même la consultation avec un motif. La navigation respecte les protections des brouillons ; si elle est annulée ou si les permissions ne sont pas valides, l’arrivée n’est pas confirmée. Les constantes existantes sont accessibles dans le parcours de consultation. Avant consultation, une confirmation permet la remise en attente avec conservation du numéro et suppression de la confirmation d’arrivée. Une salle avec un patient appelé ne peut pas être libérée en le déclarant pris en charge sans consultation terminée. Aucun changement de page ni démarrage n’est automatique. Les états, identités et heures restent limités à la mémoire de cette session : aucune notification inter-appareils, authentification réelle ou synchronisation sécurisée n’est implémentée.

### Champs numériques — primitive partagée

Les champs numériques utilisent `components/ui/numeric-input.tsx`, construit sur `Input` shadcn/ui. La primitive ne convertit ni n’arrondit les valeurs ; chaque formulaire conserve ses propres règles et permissions. Les mesures cliniques et les montants ne reçoivent pas de boutons d’incrément implicite. Le numéro d’ordonnance utilise une validation explicite, décrite ci-dessous.


### Infobulles et dates — règle globale

Aucune infobulle au survol ou au focus, y compris les attributs HTML `title` utilisés comme aide. Les commandes conservent leurs noms accessibles ; les explications nécessaires sont affichées dans la page ou dans une fenêtre ouverte volontairement. L’ancien adaptateur `Tooltip` ne produit plus de bulle et ne transmet plus de `title` natif. Ne pas dissimuler les réactions allergiques ou l’auteur d’un document dans une infobulle.

Les champs de date libre utilisent `DatePicker`, assemblé avec Calendar et Popover shadcn/ui, en conservant les bornes, la date locale et les règles de chaque formulaire. Les créneaux calculés de rendez-vous, les filtres par période prédéfinie et les sélections d’heure ne deviennent pas des dates libres. Le filtre Type de l’Agenda utilise le Combobox shadcn Popover + Command, avec recherche et choix « Tous les types », sans mélanger le type et l’urgence.

### Champs : contour et focus

Les primitives `Input` et `Textarea` shadcn adoptent un contour neutre `#75808f` et une surface blanche `#ffffff`, que les contextes spécialisés peuvent adapter. Les saisies et combobox, y compris dans les dialogues rendus hors de la page principale, portent au focus un seul contour fin de 1 px `#233b63`, placé sur le bord intérieur du champ ; en état invalide, il devient `#b42318`. Les ombres et anneaux de focus internes au champ sont neutralisés pour éviter les contours doubles. Le focus ne remplace ni le libellé ni le texte d’erreur. Les cases à cocher, boutons radio, champs fichier et boutons ordinaires gardent leurs états propres. Éviter de retirer le contour sans fournir un repère visible équivalent ; vérifier aussi les contrôles composites et les fenêtres défilantes.

### Archivage et historique des détails patient — session de démonstration

L’archivage est réversible, confirmé et réservé aux profils autorisés à consulter et modifier les dossiers. Le dossier est masqué des listes actives mais reste accessible dans « Archivés » ; aucune donnée clinique ni réservation existante n’est supprimée. Les nouveaux rendez-vous et les nouvelles arrivées sont bloqués jusqu’à réactivation ; les rendez-vous préexistants restent visibles et signalés. Un passage ou une consultation en cours empêche l’archivage. La réactivation ne modifie pas les rendez-vous conservés.

Dans la modale de modification des détails, l’historique repliable liste les modifications de la session avec champs, anciennes et nouvelles valeurs, profil et heure quand disponibles ; il est réservé aux profils autorisés à modifier les dossiers. Les noms anciens non séparés ne sont pas présentés comme un prénom ou un nom confirmé. Les événements d’archivage et de réactivation sont également affichés. Aucun historique antérieur n’est inventé. Ces données, permissions et identités sont locales et temporaires : ce n’est ni une authentification réelle, ni un audit durable ou fiable. Une mise en production exige contrôle d’accès serveur, traçabilité inviolable et conservation sécurisée ; ne pas utiliser de vraies données.

### Constantes et impression

Les constantes de consultation et de préconsultation utilisent `NumericInput` fondé sur Input shadcn ; les décimales restent saisies comme texte, sans conversion ou incrément implicite, et la tension reste un champ composé. Les exemples grisés ne sont pas des mesures. Pas de boutons − / + pour les mesures cliniques.

Les réglages « Lignes par page », format papier et couleur sont regroupés dans Mon profil > Affichage et impression. Le nombre de lignes reste commun à la session et conserve ses autorisations existantes. Leur portée existante reste **commune au cabinet pendant la session**, y compris la couleur des demandes de bilan ; ce ne sont pas des préférences personnelles. Leur modification conserve l’autorisation `settings.manage`. La numérotation et l’en-tête restent dans Paramètres ; déplacer les commandes ne modifie ni les documents ni la persistance.

Les recherches composites (`SearchField` et recherche patient de l’en-tête) affichent un seul repère de focus contrasté sur leur conteneur arrondi ; le champ interne ne doit pas ajouter de rectangle. La commande d’effacement conserve son propre focus clavier.

Dans les listes recherchables `Command`, le focus de la recherche est signalé par un fond légèrement teinté et un trait inférieur marine contrasté sur toute la ligne avec son icône, sans cadre épais ni rectangle autour du champ interne. Ce repère reste visible au clavier, y compris dans les listes rendues par portail.

Dans Mon profil, Papier et Encre utilisent chacun un contrôle segmenté ; les trois catalogues sont regroupés sous Référentiels avec des sous-onglets accessibles au clavier.

Le réglage « Lignes par page » est dans Mon profil > Identité. Il conserve sa portée commune à la session et s’applique aux mêmes listes ; le nombre de dossiers n’est affiché qu’aux profils autorisés à les consulter. Les préférences de constantes sont dans Mon profil > Référentiels > Constantes, sans changer leur portée par médecin.

Le prochain numéro d’ordonnance utilise une saisie entière avec deux flèches haut / bas superposées et validation explicite. Les flèches au clavier fonctionnent aussi dans le champ et les cibles tactiles sont agrandies. La valeur en cours d’édition ne modifie pas la séquence tant qu’elle n’est pas appliquée ; la prévisualisation indique le numéro effectivement enregistré. Les valeurs invalides ou déjà attribuées sont refusées sans arrondi ni remplacement silencieux, et les ordonnances existantes conservent leur numéro. La protection de démonstration est aussi vérifiée dans le reducer, en complément du droit `settings.manage` ; une validation serveur reste indispensable en production.

### Défilement du profil

Mon profil dispose d’une seule zone principale de défilement verticale, avec barre fine lorsqu’elle est nécessaire, accessible à la molette, au toucher et au clavier. L’en-tête et les onglets défilent avec le contenu, sans repositionnement automatique au changement d’onglet. Les sous-onglets de référentiels conservent leur défilement horizontal et les listes de statistiques longues leurs zones propres. Le système ou navigateur peut masquer temporairement les barres.

### Statistiques de session

Les statistiques du profil excluent les exemples historiques : motifs et diagnostics sont comptés une fois par consultation terminée, les médicaments par ligne de prescription, et les bilans selon les demandes créées en session. Les ordonnances express de la session sont prises en compte séparément. Les consultations en cours, les documents de démonstration initiaux et les résultats externes non attribués ne sont pas présentés comme activité réalisée. Les données sont volatiles ; les suggestions de prescription restent un mécanisme distinct susceptible d’utiliser des exemples fictifs et exigent une vérification.

### Profil : photo et mot de passe fictif

La photo est modifiable uniquement depuis le profil du membre actuellement simulé ; l’équipe ne peut pas modifier le portrait d’autrui. L’ajout d’un membre demande une valeur fictive initiale et le profil courant permet de simuler son changement. La valeur n’est pas envoyée, ne permet aucune connexion et est perdue au rechargement. Un dérivé est conservé uniquement en mémoire pour simuler la vérification ; il ne constitue pas une authentification, et il ne faut jamais saisir un vrai mot de passe. L’application ne dispose pas encore de connexion ni de changement d’identité utilisateur réel.

### Listes de sélection recherchables

Les listes longues ou évolutives, y compris les filtres de catalogue, utilisent une sélection recherchable shadcn (Popover et Command). Les listes courtes et fixes, notamment le sexe, le groupe sanguin et la gravité, présentent directement leurs options sans recherche. Les valeurs et validations métier restent inchangées ; la recherche filtre les libellés, Échap referme la liste avant la fenêtre parente et le focus retourne à la commande. Les dates conservent leur calendrier et les nombres leurs champs numériques.

### Profil : sous-onglets des modèles

Les modèles d’ordonnance et d’analyses sont séparés en sous-onglets arrondis, sur le même principe que les référentiels. Le sous-onglet des modèles d’examen clinique n’existe plus : l’examen clinique se saisit librement dans la consultation. Sur petit écran, la rangée défile horizontalement et l’onglet actif reste visible. Un brouillon d’ordonnance reste monté lors du passage d’un sous-onglet à l’autre ; cela ne constitue pas une sauvegarde durable.

### Archivage depuis les détails patient

L’archivage et la réactivation sont des actions distinctes de l’enregistrement des coordonnées, regroupées sous « Gestion du dossier » dans la fenêtre de modification. Une confirmation décrit les conséquences et les contrôles métier restent inchangés. Si des détails ont été modifiés sans être enregistrés, leur abandon doit être confirmé avant d’accéder à cette action ; annuler l’archivage rouvre les détails.

### Salle d’attente

Les appels globaux utilisent toute la file, indépendamment des filtres ; l’appel d’une carte médecin utilise la file de ce médecin. L’éligibilité, les autorisations et l’ordre existant sont conservés : une urgence signalée ne modifie pas automatiquement l’ordre. Les statuts distinguent appel, arrivée confirmée et consultation. Les compteurs portent sur les médecins actifs et tiennent compte des occupations de salles partagées ; les horaires de travail ne sont pas vérifiés. Le repère de 15 minutes est purement visuel, non clinique. Les colonnes défilables affichent leur barre et une indication ; noms et alertes peuvent revenir à la ligne.

### Motif de préconsultation

La préconsultation propose un motif facultatif recherché dans les listes de démonstration et personnelles du médecin, à partir du catalogue clinique. Le motif d’un passage sans rendez-vous est repris s’il existe ; les réservations actuelles ne portent pas de motif. Le motif reste lié à un passage ou rendez-vous du jour non ambigu et au médecin destinataire ; en l’absence d’une telle association, le champ est désactivé. L’enregistrement de la fiche exige toujours au moins une constante valide. Le motif est proposé au démarrage de la consultation, modifiable et à confirmer par le médecin ; une consultation déjà commencée n’est pas modifiée. La garde des brouillons et les confirmations couvrent aussi le motif. Les informations restent en mémoire de session et ne constituent pas un diagnostic.

Les sélecteurs de motif en préconsultation, au démarrage et à la modification d’une consultation proposent uniquement les entrées actives du catalogue de démonstration explicitement associées à la spécialité du médecin destinataire ; les motifs personnels correspondants sont placés en premier. Les motifs personnels sans association vérifiable ne sont pas ajoutés automatiquement. Une spécialité inconnue ou sans entrée ne provoque pas de repli vers toutes les spécialités : aucun motif supplémentaire n’est proposé. Un motif déjà enregistré ou transmis reste visible sans être effacé, même hors catalogue. Les associations sont indicatives et non cliniquement validées.

Dans Mon profil → Référentiels → Mes motifs favoris, chaque médecin peut ajouter et retirer ses propres motifs associés à sa spécialité. Les favoris existants sans correspondance restent visibles et peuvent être retirés, mais ne sont pas proposés lors de la sélection clinique. L’état est en mémoire de session uniquement ; les contrôles de rôle et de propriété sont appliqués aux actions de démonstration, sans prétention d’authentification réelle.

Les listes personnelles de motifs et diagnostics sont vides au début d’une nouvelle session : les sélecteurs s’appuient sur le catalogue clinique affiché dans Référentiels. Les favoris de motifs peuvent ensuite être choisis dans ce catalogue, selon la spécialité du médecin. Aucun motif libre nouveau n’est proposé dans le sélecteur de préconsultation ; un motif déjà enregistré reste visible. Les historiques et données de patients ne sont pas supprimés. Le catalogue conserve ses entrées de démonstration et d’enrichissement : il demeure incomplet, non officiel et non validé cliniquement.

### Protection des références de constantes liées à l’âge

Les seuils adultes non validés de démonstration ne s’appliquent qu’en présence d’une date de naissance valide confirmant au moins 18 ans à la date connue de la mesure. Les âges arrondis ou fictifs ne servent pas de substitut. Pour un mineur ou si la date de naissance ou de mesure est absente, invalide ou future, les mesures restent saisissables et visibles mais sans plage adulte, coloration d’interprétation ni conclusion « dans la plage ». L’IMC calculé reste affiché sans classification adulte. La même règle s’applique à la préconsultation, à son résumé dans le dossier, à la modale et à la consultation ; pour les valeurs copiées depuis une préconsultation, la date d’origine doit aussi être connue et éligible. Aucun seuil pédiatrique n’est inventé. Les seuils adultes conservés sont exclusivement des exemples non validés, impropres aux soins réels.

### Suivi principal du dossier

Les formulaires de création et de modification du patient proposent aux profils habilités à modifier les dossiers un « Suivi principal » facultatif, choisi parmi les libellés actifs du catalogue clinique de démonstration. Il s’agit d’un libellé de contexte du dossier, différent du motif de la visite, et non d’un diagnostic confirmé ni d’une pathologie ajoutée automatiquement. Les anciens libellés restent conservés et sélectionnés, même hors catalogue, tant qu’ils ne sont pas modifiés ; « Non renseigné » est possible. Les changements effectués depuis la modale de modification apparaissent dans l’historique de session visible aux profils `records.edit`. La création par un profil sans ce droit ne permet pas de définir ce libellé. Les données restent volatiles et les permissions sont fictives.

La barre de la salle d’attente aligne le titre, les commandes son et sorties, la recherche et les filtres médecins sur une ligne à 1366 px. Sur écran plus étroit, les éléments passent à la ligne et la liste de médecins reste défilable horizontalement, sans masquer les commandes.
Les cartes « À venir » reprennent la structure compacte des cartes en attente : heure, avatar, identité et médecin, avec une action d’arrivée indépendante à droite lorsque la largeur le permet. Les noms longs et les petits écrans peuvent revenir à la ligne sans tronquer les informations.

Les médecins sont affichés dans l’interface au format « Dr. A. Nom » ; « (Vous) » dépend de l’identifiant de session. Les autres membres gardent leur nom habituel. Les noms complets restent enregistrés et disponibles dans les champs d’identité et les historiques ou documents d’origine ; l’abréviation ne modifie ni les données ni les identifiants. La recherche par prénom complet est maintenue dans les sélecteurs de médecin concernés.
Dans « Médecins et salles », le bouton d’appel nomme le premier patient en attente pour ce médecin au lieu d’afficher le décompte des réservations. Les filtres ne changent pas la file d’appel ; les contrôles de droits, de disponibilité et de salle partagée restent appliqués. Le patient déjà appelé ou en consultation reste identifié séparément.

La salle d’attente privilégie une hiérarchie lisible : titre et contrôles alignés, recherche dont l’indication tient à 1366 px, panneaux légèrement bordés et cartes homogènes. Les actions ont des cibles tactiles cohérentes ; les appels indisponibles restent visiblement désactivés sans infobulle. Les trois colonnes, les états, les filtres et les confirmations conservent leurs règles existantes et passent en disposition adaptée sur petit écran.
L’en-tête de l’Agenda regroupe le titre, la vue Jour/Semaine, les filtres médecins et la recherche sur une ligne à 1366 px ; les groupes se replient ou défilent sur les écrans étroits. Le bandeau d’explication permanent a été retiré sans modifier les données de session ni les règles de réservation.
Dans l’Agenda, une priorité marquée urgente est signalée en vue Jour par le badge textuel rouge « Urgent » (libellé accessible « Priorité urgente ») ; une première consultation reçoit un badge bleu-gris distinct. Les autres types et la priorité normale restent textuels. En vue Semaine, les créneaux compacts utilisent les repères « Urgent » et « 1re » et conservent le libellé complet accessible dans le bouton. Ces badges reflètent uniquement la classification enregistrée, sans diagnostic ni triage automatique ; ils ne modifient pas l’ordre d’appel.


### Catalogue clinique importé (version actuelle)
Le fichier `data/catalogue-clinique-import.csv` remplace les catalogues cliniques antérieurs : 1 046 motifs et 979 diagnostics, six colonnes source et spécialités indicatives. Les identifiants `MOT-` et `DIA-` sont internes au fichier, non des codes médicaux. La recherche inclut les synonymes ; l’export conserve les champs source en neutralisant les formules de tableur. Les motifs proposés pour une nouvelle consultation correspondent à la spécialité reconnue du médecin ou aux entrées explicitement communes à toutes les spécialités ; aucune spécialité non reconnue ne reçoit une correspondance supposée. Les favoris restent enregistrés mais ne sont proposés que si leur libellé appartient au nouveau catalogue et à la spécialité. Les anciens diagnostics restent résolubles pour consulter ou modifier des dossiers et modèles existants, sans être proposés comme nouveaux diagnostics. Les paragraphes antérieurs décrivant les catalogues `demo-4` et enrichi sont historiques et ne décrivent plus les sélections actuelles. La validation médicale et la sécurité de production restent nécessaires.

### Agenda — lisibilité Jour et Semaine
La navigation de date est regroupée dans une zone distincte et les périodes du jour ont une hiérarchie et un compte de créneaux plus lisibles. Les lignes évitent les mentions redondantes « Exemple », « Priorité normale » et les types non renseignés, sans modifier les données ; les badges d’urgence et de première consultation restent visibles. En semaine, la règle horaire dispose de suffisamment de largeur pour afficher les heures et les cartes privilégient le nom, avec les détails conservés pour les technologies d’assistance. Un défilement reste nécessaire lorsque les horaires sont rapprochés, afin de garder chaque créneau accessible indépendamment. Les filtres, réservations et indicateurs d’indisponibilité restent en place.

### Recherche dans les listes
Les sélecteurs recherchables partagent un champ de recherche compact : icône centrée, texte non tronqué lorsque l’espace le permet et séparateur discret. Un contour fin bleu foncé et le changement de fond signalent le focus sans imposer de bordure épaisse ; le libellé accessible reste propre à chaque liste. Le filtrage, la sélection au clavier et Échap sont conservés.

### Note — médicaments proposés à la prescription
Utiliser uniquement la liste des médicaments dont le statut est « actif » dans le référentiel pour les nouveaux choix dans les ordonnances, les prescriptions et les traitements chroniques. Conserver la lecture des prescriptions et traitements déjà enregistrés, même si un médicament n’est plus actif. Le statut indiqué par le fichier ne prouve pas une autorisation ou une disponibilité actuelle : une vérification reste nécessaire avant prescription. Cette règle est appliquée aux sélecteurs et aux actions métier en session. Les anciennes lignes restent consultables ; les produits non actifs ou non reconnus ne peuvent pas être réutilisés, modifiés comme traitement en cours ou repris, mais leur arrêt ou correction reste possible. Les modèles et traitements réutilisés signalent les lignes exclues et demandent une vérification. Les identifiants personnalisés ou anciens ne sont pas rapprochés automatiquement d’un produit. L’index `data/active-medicine-ids.json` est généré depuis le catalogue par `tools/import_active_medicine_ids.py` ; toute mise à jour du fichier doit régénérer cet index et reconstruire l’application. Un décalage de version entre index et fichier bloque le chargement. Ce contrôle local n’est pas une sécurité serveur ni une vérification réglementaire.

### Consultation — résultats biologiques à comparer
À la demande explicite ultérieure, une section distincte est placée sous les constantes dans l’onglet Consultation : recherche dans les 398 analyses du catalogue v3, valeur numérique (y compris un comparateur comme « < ») ou qualitative et date de réalisation par calendrier. À la demande de l’utilisateur, les champs de choix du type et de l’unité ne sont plus affichés : le type est déduit de celui indiqué dans le fichier et une unité simple du catalogue est enregistrée automatiquement après affichage d’un avertissement de vérification ; une unité absente ou multiple reste non renseignée. Les unités déjà enregistrées sont conservées lors des corrections. Si l’unité du compte rendu diffère du catalogue, ne pas saisir cette valeur dans ce formulaire. Les unités et types du fichier ne sont pas validés cliniquement : vérifier le compte rendu original, sans conversion, seuil ou interprétation automatique. La saisie est manuelle et ne devient ni prescription ni compte rendu de laboratoire validé.

Les valeurs saisies dans les consultations de la session sont affichées pour le même patient, avec leur date et leur auteur ; une consultation ouverte du médecin autorisé permet de corriger ses propres lignes, avec conservation des anciennes valeurs dans l’historique local. Les résultats d’autres patients ne sont pas rapprochés ; aucun document existant n’est automatiquement interprété ou relié. Les permissions locales `records.edit` et `results.view`, le médecin propriétaire et l’état de consultation sont contrôlés par le reducer. Les brouillons survivent au changement d’onglet de consultation, et les résultats restent uniquement en mémoire de session : recharger la page les efface. Aucune authentification, validation de laboratoire ou persistance de production n’est fournie.


### Actualisation du catalogue d’analyses
Le fichier `catalogue-analyses.csv` fourni remplace la version précédente : SHA-256 `4f0563f880acaa2b666583392188596e005c34bd48de895d0da35d6b1ff8bf62`, 398 entrées et 10 champs source. Les huit champs historiques, identifiants et libellés sont identiques à ceux de v3 ; les nouvelles colonnes sont `unité` et `type_résultat`. Elles sont visibles dans le référentiel et utilisées comme indications lors de la saisie manuelle des résultats, sans imposer de conversion ou de diagnostic. Les historiques, modèles et valeurs déjà saisis ne sont pas réécrits. L’export reprend les dix colonnes en neutralisant les formules de tableur.

### Contexte clinique dans l’en-tête de consultation
Les pastilles d’allergies affichent uniquement le nom et le type (allergie ou intolérance). La réaction et la date ne sont pas affichées dans cet en-tête compact ; elles restent inchangées et consultables dans « Allergies et antécédents ».

### Consultation — disposition des mesures
À partir de 1024 px, les cartes « Constantes » et « Résultats biologiques à comparer » sont côte à côte ; sur les écrans plus étroits elles s'empilent. Les constantes sont disposées par deux, de même que la valeur et la date du résultat ; la recherche d'analyse conserve toute la largeur pour faciliter la lecture. Cette organisation ne modifie ni les règles de saisie ni les données. Vérifications de disposition et d'accessibilité ciblées à 320, 390, 768, 1024 et 1366 px ; capture à 1366 × 768 correspondant à la page, sans barres du navigateur ou de Windows.

### Date et heure dans la navigation
Sur les écrans d'au moins 1280 px, la barre principale affiche avant la recherche la date et l'heure locales de l'appareil, en français et sur une seule ligne. L'heure est actualisée au changement de minute et au retour dans l'onglet ; elle dépend de l'horloge et du fuseau de l'appareil, sans synchronisation médicale ou serveur. L'affichage est masqué sur les écrans plus étroits pour préserver la navigation et les actions.

### Consultation — historique à droite
À partir de 1280 px, constantes, résultats biologiques et consultations précédentes occupent trois colonnes égales ; à 1024 px les deux premières restent côte à côte et l'historique passe dessous ; sur mobile les panneaux s'empilent. Les éléments d'historique se déplient en lecture seule sans quitter ni modifier la consultation en cours. La liste combine les consultations fictives identifiées comme telles et les consultations terminées précédentes du même patient en mémoire de session ; elle exclut la consultation courante. Les détails affichent les données disponibles, sans comparaison automatique. Les résultats biologiques saisis en session ne sont affichés que si `results.view` est accordé. Les données de session disparaissent au rechargement ; les exemples ne constituent pas un historique réel. Le libellé visuel abrégé « Fréq. respiratoire » conserve son nom accessible complet.

### Diagnostics lisibles dans les consultations
Les diagnostics sélectionnés et les détails de consultation affichent leur libellé plutôt que leur identifiant. Les identifiants du catalogue importé sont résolus exactement avec celui-ci ; les anciennes valeurs sont résolues par leur registre historique de libellés, sans réécriture ni équivalence médicale automatique. Par exemple, les anciens E11 et I10 du jeu de démonstration portent les libellés « Diabète de type 2 » et « Hypertension essentielle », également présents dans le catalogue importé. Un identifiant non reconnu est signalé comme tel sans inventer de diagnostic ; il reste conservé dans les données d'origine. La recherche de l'historique patient utilise également les libellés. Les libellés importés ne sont pas une validation clinique.

### Historique — résultats fictifs, ordonnances et constantes
Deux résultats HbA1c synthétiques avec dates fictives ont été ajoutés à deux consultations de démonstration d'Amira. Ils apparaissent comme exemples fictifs dans le détail et dans les résultats à comparer, uniquement pour le bon patient et avec `results.view` ; ils ne sont ni extraits des notes ni injectés dans les données manuelles ou les comptes rendus. Les dates fictives de mesure de constantes des quatre consultations de démonstration d'Amira sont explicites dans `lib/demo-consult-history.ts` ; aucune date n'est inventée pour les autres historiques. Les valeurs hors des plages adultes de démonstration sont affichées en rouge et avec une mention textuelle, seulement si l'âge adulte et la date de mesure sont fiables et si la valeur est syntaxiquement exploitable. Sinon aucune interprétation n'est affichée. Ces plages ne sont pas validées et ne constituent pas un diagnostic ; en particulier, la glycémie doit être interprétée selon le contexte de prélèvement. Le détail d'une ordonnance liée remplace la répétition de ses médicaments dans le résumé ; les éventuels médicaments non repris dans l'ordonnance restent affichés séparément. Les données originales ne sont pas modifiées.

### Notes des consultations antérieures
À la demande de l'utilisateur, les notes des consultations fictives antérieures ne sont plus affichées dans le panneau d'historique ni dans le détail du dossier et ne participent plus à la recherche de cet historique. Leurs données sources restent inchangées. Les notes et fonctionnalités distinctes du dossier ne sont pas modifiées.

### Facturation — encaissement depuis la consultation
L'onglet conserve « Créer la facture » et propose « Créer et encaisser » après validation des actes, du total et de la part assureur prévue. Une confirmation indique la part patient et permet de saisir un montant entier total ou partiel ainsi qu'un mode de paiement recherché. Une part patient nulle ne déclenche pas d'encaissement. La création et le premier paiement sont appliqués ensemble par le reducer, qui vérifie à nouveau permissions, montants, tarifs, mode et absence de facture existante. Une facture créée avec un solde restant peut ensuite être réglée depuis ce panneau ou Finances, par le flux de paiement existant ; le montant reçu ne peut dépasser le solde. Le statut présenté concerne la part patient et ne certifie pas le règlement de l'assureur. Comme auparavant, le modèle conserve le cumul encaissé et le dernier mode/date, pas un journal détaillé de chaque versement. Il s'agit d'une démonstration en mémoire de session, sans transaction bancaire, authentification réelle, persistance ni garantie comptable.

### Modèles d'analyses et catalogue importé
Les deux modèles préchargés de démonstration ont été revus : chacun n'utilise que des libellés exactement présents dans le catalogue d'analyses à dix champs. Le modèle HTA/métabolisme comporte notamment cholestérol total, HDL, LDL et triglycérides individuellement, ainsi que sodium et potassium sanguins, en remplacement des libellés absents « Bilan lipidique » et « Ionogramme sanguin » ; cela ne prétend pas reconstituer un bilan complet ni une équivalence automatique. Le modèle de suivi du diabète conserve ses quatre analyses disponibles, mais sa fréquence trimestrielle a été retirée du titre. Les modèles sont identifiés comme exemples à adapter ; leur composition est consultable avant application et chaque prescription doit être vérifiée cliniquement selon le patient et le laboratoire. Les modèles personnels et les sélections historiques ne sont pas migrés ni réécrits ; ceux qui comportent des analyses absentes restent signalés et ne sont pas appliqués. Comme le reste de l'application, les modifications et modèles personnels ne persistent que dans la session.

### Examens biologiques — prescription et bilans précédents
À partir de 1280 px, la prescription occupe les deux tiers de l'onglet et « Bilans précédents » le tiers droit ; modèles/catalogue et sélection restent deux zones distinctes à l'intérieur de la prescription. À largeur intermédiaire, l'historique passe sous la prescription ; sur mobile, les zones s'empilent. Le champ de recherche, les catégories, la pagination, les modèles, la sélection, le réordonnancement, l'urgence, le jeûne, l'indication et l'impression restent disponibles.

L'historique, consultable sans modifier la prescription, distingue les analyses sélectionnées lors de consultations terminées (impression ou réalisation non confirmée), les résultats saisis manuellement, les documents du dossier et les exemples fictifs. Les documents ne sont pas rapprochés automatiquement d'une consultation ; une origine inconnue reste indiquée. Seuls les éléments du patient antérieurs à la consultation sont proposés ; les données de résultats exigent `results.view` et les documents confidentiels suivent le contrôle `results.sign` du dossier. Les valeurs sont restituées sans conversion ni interprétation automatique et invitent à vérifier l'original. Les sélections et résultats de session ne sont pas persistés après rechargement.

### Ordonnance — retrait du bloc Consignes
Le bloc de saisie « Consignes » n'est plus affiché dans l'onglet Ordonnance. Les éventuelles valeurs enregistrées précédemment restent inchangées dans les données de consultation, mais ne sont plus accessibles dans cet onglet ; elles n'étaient pas incluses dans l'ordonnance imprimée. L'indicateur de l'onglet reflète désormais les médicaments visibles. La sélection, les posologies et les traitements chroniques ne sont pas modifiés.

### Rendez-vous — retrait du type et de la priorité
À la demande de l'utilisateur, les champs « Type de rendez-vous » et « Priorité » sont retirés des parcours de réservation et d'édition, ainsi que leurs indications et badges dans l'Agenda, la salle d'attente et l'historique du patient. Les nouvelles réservations ne créent plus ces classifications ; les anciennes valeurs éventuellement présentes restent dans les données historiques et sont conservées lors d'un déplacement, d'un changement de médecin ou d'une annulation, sans pouvoir être modifiées dans l'interface. Les éléments historiques de suivi liés exclusivement à ces champs ne sont plus affichés. Les contrôles de disponibilité, de permissions, les salles, les arrivées et l'ordre d'appel restent inchangés. Il n'y a plus de signal visuel de priorité urgente dans ces parcours ; l'application ne réalise aucun triage médical et ne doit pas servir à évaluer ou gérer une urgence. Les données et leur conservation restent limitées à la session de démonstration.

### Référentiels et demandes de bilans — révision
L'entrée « Mes motifs favoris » est retirée des Référentiels ; les données de favoris existantes ne sont pas détruites. L'onglet Examens biologiques reste consacré à la préparation des demandes : les textes explicatifs et listes de composition des modèles signalés par l'utilisateur ne sont plus affichés dans cet onglet. Les modèles restent identifiés comme exemples à adapter ; leur application sélectionne les analyses modifiables avant impression. Le catalogue importé reste non validé cliniquement.

Le panneau droit est renommé « Demandes de bilans précédentes ». Il ne présente plus les valeurs, comptes rendus ni résultats saisis, qui restent conservés dans leurs espaces d'origine. Il affiche uniquement les sélections d'analyses des consultations de session terminées et les documents explicitement identifiés comme demandes, sous réserve des droits d'accès aux documents ; aucun résultat n'est inféré comme demande. Une sélection de consultation est indiquée comme telle : ni son impression ni sa réalisation ne sont confirmées. Les demandes anciennes issues d'un simple résumé sont identifiées comme reconstituées. Sans demande disponible, l'état vide est affiché plutôt qu'un exemple inventé. Les données demeurent en session de démonstration.

### Reprise d'une demande de bilan
Les boutons « Enregistrer modèle » et « Imprimer » sont côte à côte, sans supprimer les contrôles ni les options d'impression existants. Le bouton « Renouveler ce bilan » ajoute à la demande en cours les analyses d'une sélection de consultation terminée ou d'une demande structurée autorisée, sans doublons ni remplacement des choix existants. La reprise ne copie ni résultats, ni urgence, ni jeûne, ni indication : le médecin doit vérifier et adapter la demande avant impression. Aucun document n'est imprimé automatiquement. Une liste absente du catalogue ou reconstituée à partir d'un résumé ne peut pas être reprise automatiquement ; l'utilisateur est invité à sélectionner les analyses manuellement. Les permissions, la lecture seule et les données d'origine restent inchangées.

### Sources des analyses — sous-onglets
La partie gauche de la demande biologique comporte deux sous-onglets accessibles au clavier : « Catalogue » (ouvert par défaut) et « Modèles ». Le changement conserve la recherche, la catégorie et la pagination du catalogue tant que l'onglet Examens biologiques reste ouvert, ainsi que les analyses sélectionnées dans la consultation. La demande courante et les demandes précédentes restent visibles ; sur écran étroit, les sections s'empilent. Un état vide est prévu si le médecin n'a aucun modèle. Les modèles restent explicitement applicables et les analyses reprises demeurent modifiables avant impression.

### Demande d'analyses compacte
Les lignes des analyses sélectionnées utilisent moins d'espacement vertical pour afficher davantage d'éléments à l'écran, tout en conservant le retour à la ligne pour les noms longs, les commandes de retrait d'au moins 40 × 40 px (44 px en tactile selon les styles communs), leur nom accessible et le réordonnancement existant. Les contrôles de demande et d'impression restent inchangés.

### Listes du catalogue et des modèles d'analyses
Dans chaque sous-onglet, les analyses et les modèles sont présentés en listes verticales à lignes pleine largeur, avec retour à la ligne des libellés longs. Chaque analyse reste un bouton à état `aria-pressed`, identifié visuellement par un signe d'ajout ou une coche ; un modèle indique « Ajouter » ou « Ajouté » sans retirer les analyses existantes. La recherche, le filtrage, la pagination, les avertissements des modèles incompatibles et les états vides sont conservés.


### Catalogue des analyses — liste sans pagination
Dans l’onglet Examens biologiques, le catalogue affiche toutes les analyses correspondant à la recherche et à la catégorie dans une liste défilante accessible au clavier ; il ne dépend pas du réglage général de pagination. Le nombre de résultats, la recherche et la sélection restent disponibles. Ce changement ne modifie pas les réglages ni la pagination des autres écrans.

### Défilement du traitement chronique
À partir de 1280 px, le traitement et son formulaire défilent indépendamment de l'historique ; les deux zones sont nommées, accessibles au clavier et conservent une barre de défilement discrète. Sur les écrans plus étroits, le défilement reste commun pour préserver l'ordre de lecture et éviter des zones imbriquées. L'en-tête patient reste visible. Aucun contenu médical ni événement historique n'est modifié.

### Durée et quantité du traitement chronique
Un champ numérique unique et une liste d'unités recherchable remplacent le commutateur durée/quantité, lors de l'ajout, la modification et la reprise. Les unités regroupent jour(s), mois et conditionnements ; changer d'unité conserve le nombre saisi. Les durées et les quantités restent distinctes dans les données et à l'affichage (Qsp uniquement pour une durée). Les valeurs historiques non reconnues restent affichées sans conversion tant qu'elles ne sont pas modifiées.

### Référentiel médicaments : disponibilité active
Le référentiel visible, comme les sélecteurs de prescription, n'affiche que les produits dont le champ `availability` vaut `active` dans le fichier fourni (5 425 au moment de l'import). La recherche et la pagination s'appliquent à ce sous-ensemble. Les autres lignes ont été retirées de la copie du catalogue utilisée par l’application ; les données historiques saisies en session ne sont pas effacées. Le statut du fichier ne garantit pas la disponibilité ou l'autorisation actuelles.


### Catalogue médicaments et exemples initiaux
La copie utilisée par l’application contient uniquement les 5 425 produits marqués `active` dans le fichier fourni. Le SHA-256 enregistré identifie le fichier source initial, non la copie filtrée. Les traitements et prescriptions fictifs initiaux sont alignés sur ces produits ; les anciens modèles fictifs non alignés sont remplacés par des exemples à adapter. Aucune migration ou réécriture des données saisies en session n’est effectuée.

### Traitement chronique : recherche et lisibilité
La recherche des médicaments compare les termes aux champs individuels (marque, DCI, dosage, forme et conditionnement) sans concaténer leurs frontières. Les correspondances exactes ou par début de marque sont classées en premier, puis les autres correspondances réelles ; plusieurs termes peuvent correspondre à des champs différents. Les résultats présentent le nom puis les caractéristiques utiles sans répéter la DCI. L'historique est affiché du plus récent au plus ancien, sans changer l'ordre des données ou le calcul des posologies antérieures. Les zones de défilement, permissions et confirmations existantes sont conservées. La mention « actif » n'atteste pas une disponibilité ou une autorisation réelle.

### Suivis principaux multiples
Le champ facultatif « Suivis principaux » permet d'ajouter et retirer plusieurs libellés du référentiel à la création ou depuis Modifier dans le dossier. Un ancien libellé unique, même absent du référentiel actuel, reste une valeur distincte et peut être conservé ou retiré ; les nouvelles entrées sont validées sans doublon. Il ne s'agit pas de diagnostics confirmés : les diagnostics de consultation restent indépendants. Le dossier montre tous les suivis, les autres affichages utilisent une synthèse compacte et les masquent sans `records.view` ; la recherche par suivi est soumise au même droit. Les changements sont tracés dans l'historique du dossier de la session, sans stockage durable ni authentification réelle.

### Association facultative d'un médicament à un suivi
Lors de l'ajout d'un médicament au traitement chronique, une liste recherchable propose uniquement les suivis principaux du patient et « Aucun suivi associé », valeur par défaut. Elle reste facultative même si aucun suivi n'existe. Le choix est un libellé conservé comme instantané sur la ligne et dans l'historique : modification, arrêt ou reprise conservent l'association initiale, même si le suivi est ensuite retiré du dossier. Les anciennes lignes restent sans association ; aucune indication clinique ou diagnostic n'est déduit. Le rattachement n'est pas modifiable depuis la ligne existante et les données sont limitées à la session de démonstration.

### Source des suivis principaux
Les nouvelles sélections de suivis principaux proviennent exclusivement des libellés de type « Diagnostic » du catalogue clinique importé, pas des motifs de consultation. Un libellé historique déjà enregistré, y compris un ancien motif, est conservé et peut être retiré sans conversion ; après retrait, il ne peut être ajouté à nouveau que s'il existe comme diagnostic. Le choix d'un suivi ne crée pas automatiquement un diagnostic confirmé dans une consultation.

### Réinitialisation des suivis fictifs initiaux
Les suivis préchargés des patients de démonstration ont été remplacés par des libellés présents dans le catalogue des diagnostics. Quand un ancien libellé fictif n'indiquait pas suffisamment d'information pour choisir un diagnostic du catalogue (par exemple suivi postopératoire du genou ou stade rénal inconnu), le suivi initial est laissé non renseigné plutôt que d'inventer une précision. Les antécédents, consultations et autres données ne sont pas supprimés. Les données déjà saisies dans une session ne sont pas migrées ni effacées.

### Pathologies en cours comme source unique du contexte
Cette décision remplace les sections précédentes sur la saisie des « suivis principaux » : les formulaires de création et de modification du patient n'affichent plus ce champ. Les résumés et la recherche s'appuient désormais sur les pathologies de la rubrique Allergies et antécédents dont le statut est « En cours », avec les mêmes droits de lecture. Les anciens libellés restent conservés dans les données, mais ne constituent plus cette liste. Lors d'un ajout au traitement chronique, le choix facultatif pointe vers l'identifiant d'une pathologie active du patient et conserve son nom comme instantané dans l'historique ; si elle est ensuite renommée ou guérie, l'événement passé n'est pas réécrit. Les anciennes associations sans identifiant sont affichées comme anciens suivis, sans les présenter comme des pathologies confirmées. Aucune association n'est déduite automatiquement.

### Ajout d'une pathologie depuis le catalogue clinique
La fenêtre « Ajouter une pathologie » utilise une recherche parmi tous les diagnostics du catalogue importé, indépendamment de la spécialité ; les anciennes suggestions prédéfinies et la saisie libre ne sont plus proposées. La sélection conserve l'identifiant du catalogue et son libellé, tandis que les anciennes pathologies restent intactes. Les doublons exacts par identifiant ou libellé normalisé, y compris les pathologies guéries, sont refusés ; aucune équivalence clinique entre libellés différents n'est supposée. Corriger le nom d'une entrée ne conserve pas à tort un identifiant devenu incohérent. Une pathologie nouvellement ajoutée peut ensuite être associée facultativement à un traitement chronique.

### Allergies et antécédents : revue UX et statuts
Le bouton d'ajout des allergies est placé près du titre, comme celui des pathologies ; le retrait est libellé « Retirer (erreur) » et reste une suppression de démonstration après confirmation, pas une preuve de disparition d'allergie. L'en-tête distingue explicitement les compteurs d'allergènes et de pathologies. Les événements, droits et statuts existants restent inchangés.

Pour une prochaine conception clinique, distinguer le statut clinique (en cours, rémission, résolu, rechute ou récidive selon le jugement) de la pertinence pour le suivi courant ; rémission ne signifie pas guérison, et réactivation ne prouve pas une rechute. Les anciens événements `cured` ne doivent pas être automatiquement réinterprétés comme rémission ou simple inactivité. HL7 : https://terminology.hl7.org/7.0.0/CodeSystem-condition-clinical.html ; recommandations PRSB : https://theprsb.org/wp-content/uploads/2019/10/Final_Diagnosis_Recording_Guidance.pdf . Un choix de statuts et une stratégie de migration exigent validation clinique ; le prototype ne prétend pas être conforme FHIR.


### Statuts cliniques des pathologies
La commande unique « Modifier le statut » remplace les actions directes de guérison et de réactivation. Le choix explicite propose En cours, Récidive, Rechute, Inactive, En rémission, Résolue et Statut inconnu, avec définitions et précision facultative. Chaque changement est ajouté à l’historique, sans modifier les événements précédents. Les anciennes guérisons restent identifiées « Guérie (ancien statut) » ; aucune conversion en rémission ou résolution n’est supposée.

Conformément au fonctionnement existant des suivis, les pathologies en cours, en rechute et en récidive sont proposées dans les traitements chroniques ; les autres statuts ne le sont pas. Cela ne détermine pas le besoin réel de suivi : notamment, une pathologie en rémission peut nécessiter un suivi. Une future distinction entre statut clinique et suivi actif nécessite une conception et validation cliniques dédiées ; cette interface ne constitue pas une conformité FHIR ni un dispositif médical de production.

Les pathologies fictives initiales sont désormais reseedées avec des événements de statut explicites : diabète, hypertension et asthme en cours ; appendicite résolue. Ce changement concerne les données de démonstration initiales uniquement. La lecture des anciens événements reste disponible pour préserver les données déjà saisies, sans migration silencieuse.

Les dossiers fictifs initialisés comportent en outre huit exemples de diagnostics issus du catalogue, répartis entre plusieurs patients et spécialités : notamment psoriasis en rémission, cystite en récidive après résolution, migraine en rechute après rémission, otite inactive, gastrite de statut inconnu et affections actives. L'appendicite fictive déjà présente reste résolue. Leurs dates et événements sont cohérents avec la date de démonstration. Ces scénarios illustratifs ne sont ni une recommandation médicale ni une validation clinique ; ils ne modifient pas les données saisies pendant une session.

Audit des pathologies initiales : chaque pathologie fictive possède désormais un identifiant et le libellé exact d'un diagnostic du catalogue importé. Dans les seules données fictives initiales, « Hypertension artérielle » a été remplacée par l'exemple explicite « Hypertension essentielle » et « Appendicite » par « Appendicite aiguë » ; les entrées historiques saisies ne sont pas converties. Le catalogue reste une ressource de démonstration non validée cliniquement.

### Correctifs issus de l’audit clinique (prototype)
Les identifiants de nouvelles pathologies et de changements de statut utilisent des UUID distincts ; un changement de statut immédiatement après création ne doit plus être perdu. Une date de diagnostic ou de réaction non renseignée n'est pas remplacée par une date clinique inventée : la date de saisie reste distincte. Les nouvelles saisies utilisent l'horloge locale du navigateur ; les anciennes dates et anciennes associations ne sont pas réécrites.

Le bloc et la commande d'évaluation des allergies ont été retirés de la page à la demande de l'utilisateur ; les éventuelles données d'évaluation précédemment enregistrées restent conservées. Une liste vide ne prouve pas l'absence d'allergie. Une réaction peut avoir un mécanisme inconnu et une gravité renseignée ou non. Les corrections exigent un motif, enregistrent avant/après et auteur dans la session ; une allergie erronée est masquée des alertes actives mais conservée comme saisie erronée avec son motif. Les corrections de diagnostics utilisent le catalogue.

Le suivi d'une pathologie est désormais un choix distinct du statut clinique : par défaut les pathologies actives, en rechute ou récidive sont suivies ; le professionnel peut explicitement inclure ou retirer une pathologie, y compris en rémission. Les associations médicamenteuses existantes ne sont pas réécrites. Ce journal, ces permissions et ces déclarations ne sont que des comportements de démonstration en mémoire : pas de persistance durable, authentification, contrôle serveur, piste d'audit sécurisée ni validation clinique. Aucune vérification automatique fiable des allergies médicamenteuses, des interactions ou des contre-indications n'est fournie. La page n'est pas prête pour des patients réels.


### Référentiel des allergènes et substances
Mon profil → Référentiels → Allergènes présente en lecture seule le même catalogue local que « Ajouter une allergie ». Il comporte 15 entrées issues des anciennes suggestions, classées pour la recherche, avec des identifiants internes et quelques variantes orthographiques explicites. La recherche est insensible aux accents ; les doublons par libellé ou variante connue sont refusés. Le catalogue étant incomplet, une substance absente peut être saisie après sélection explicite de « Créer » ; elle reste une entrée libre du patient et n'est pas ajoutée au catalogue. L'ancien terme isolé « Iode » n'est pas proposé comme allergène ; les mentions historiques saisies restent intactes. Aucune équivalence de classes médicamenteuses ni réactivité croisée n'est déduite. Référentiel de démonstration, non exhaustif, non validé cliniquement et sans vérification automatique des prescriptions.

### Surface des champs
Les champs de saisie et les sélecteurs reprennent le fond blanc `#ffffff`, la bordure `#75808f` et les coins de 8 px du champ de réaction. Les champs composites conservent leurs icônes et commandes ; les cases, boutons radio, champs de fichier, alertes cliniques et états d'erreur restent distincts. La présentation n'altère ni les données, ni les contrôles, ni les couleurs d'alerte des constantes.
