# Audit de la salle d’attente

## Périmètre et méthode

Audit du prototype présent dans ce dépôt : interface de la salle d’attente, état React et reducer, Agenda, parcours sans rendez-vous, consultations, absences, permissions, recherche, annonces vocales et accès aux dossiers. Lecture du code et tests ciblés du reducer et du navigateur. Ce rapport décrit l’état constaté, pas une certification médicale, de sécurité ou d’accessibilité. Aucun parcours n’a été modifié dans cet audit.

## Synthèse

La salle d’attente est utilisable pour une démonstration isolée mais **n’est pas prête pour une exploitation réelle**. Le problème fonctionnel le plus important est la désynchronisation entre la fin d’une consultation et la sortie du tableau ; l’identification de la file par nom fragilise aussi les parcours. Les informations et autorisations restent en mémoire côté navigateur.

## Constats prioritaires

### P0 — Absence de persistance, de contrôle serveur et de synchronisation

**Constaté dans l’architecture.** La file, les rendez-vous de session, les permissions et les événements sont gérés dans un état React côté client (`lib/dashboard-context.tsx`). Une actualisation perd les actions de session ; deux navigateurs ne partagent pas l’état et peuvent agir sur des copies divergentes. Le profil et les droits côté client ne garantissent pas une identité authentifiée, une autorisation serveur ou un audit. Les messages vocaux et noms affichés demandent également une politique de confidentialité.

**Impact :** perte d’arrivées ou d’appels, incohérences entre postes et exposition potentielle d’informations sensibles. Ne pas utiliser de données réelles.

**Recommandation :** pour une exploitation réelle, concevoir un stockage transactionnel et durable, une authentification, des autorisations contrôlées sur le serveur, un journal d’événements, des mises à jour multi-postes, un traitement des conflits et une politique de confidentialité/conservation. Ce n’est pas une correction purement visuelle.

### P1 — Une consultation terminée laisse le patient en salle

**Reproduit au reducer** (`tools/waiting_audit_findings_test.ts`). Enregistrer une arrivée, appeler le patient, démarrer puis terminer sa consultation : `consultFinish` ferme la consultation mais ne renseigne pas `queueDone`. `roomOccupantOf` retrouve alors l’ancien appel dans `queueCalled` et signale encore le patient comme occupant de la salle. Une action supplémentaire « Libérer la salle » est nécessaire ; le tableau et « Récemment sortis » ne sont pas mis à jour automatiquement.

**Impact :** salle présentée occupée, appel suivant bloqué et sortie non reflétée jusqu’à intervention manuelle.

**Recommandation :** définir le lien explicite entre passage et consultation, et clôturer le passage correspondant à la fin de la consultation, sans fermer un autre passage ni une autre consultation. Prévoir aussi le cas d’une consultation démarrée sans appel.

### P1 — L’identification par nom devient incohérente après modification du dossier

**Reproduit au reducer.** Après arrivée, modifier le nom dans le dossier : le dossier contient le nouveau nom mais `queueChecked` conserve l’ancien ; les appels et sorties reposent encore sur des chaînes de noms. Les homonymes sont actuellement refusés à l’arrivée, ce qui évite certaines fusions mais empêche aussi leur prise en charge par ce parcours. Un changement de nom ou un homonyme ajouté après une arrivée peut produire des liens ambigus ou périmés.

**Recommandation :** utiliser un identifiant de passage unique et l’identifiant patient pour toutes les opérations (arrivée, appel, sortie, détails et recherche), en conservant si nécessaire un instantané de nom clairement distinct. Migrer ensemble toutes les transitions et tester les homonymes, les corrections d’identité et les rendez-vous multiples.

### P1 — Réinitialisation globale pendant une prise en charge

**Constaté dans le code.** Lorsque la file est vide, y compris parce que tous les patients ont été appelés, « Réinitialiser la liste » reste disponible. Après confirmation, `queueReset` efface arrivées, appels et sorties sans vérifier les prises en charge en cours. Les rendez-vous redeviennent attendus alors qu’une consultation peut toujours être ouverte ; les passages sans rendez-vous disparaissent de la file de session.

**Recommandation :** ne pas proposer une remise à zéro globale comme correction courante ; limiter ou interdire l’opération lorsqu’un passage ou une consultation est actif, expliquer précisément ses conséquences et privilégier des corrections individuelles tracées. Décision métier nécessaire sur les passages déjà terminés.

### P1 — Un patient sans rendez-vous ne figure pas dans « Récemment sortis »

**Constaté dans le code.** La liste des sorties est construite à partir de `visits`, elle-même issue uniquement des réservations Agenda. Un patient sans rendez-vous peut être appelé et marqué pris en charge par « Libérer la salle », mais n’a pas d’entrée dans cette liste.

**Impact :** le compteur et le journal de sortie ne couvrent pas tous les passages pris en charge.

**Recommandation :** construire les sorties depuis les passages de la file, avec un lien facultatif à un rendez-vous ; distinguer clairement heure de rendez-vous et heures effectives lorsqu’elles existent.

## Autres constats

### P2 — Pas de correction individuelle d’une arrivée

**Constaté dans l’interface.** Après une arrivée erronée, aucune action individuelle visible ne permet de retirer ou corriger ce passage, de le réaffecter ou de revenir sur un appel. Les rendez-vous ayant une arrivée sont en outre protégés contre les modifications dans l’Agenda. La réinitialisation globale est disproportionnée et supprime d’autres informations.

**Recommandation :** prévoir des actions explicites et autorisées, avec confirmation adaptée, motif facultatif et conservation d’un événement ; distinguer erreur administrative, départ sans prise en charge et transfert.

### P2 — Plusieurs rendez-vous d’un même patient le même jour

**Constaté dans la validation.** `agendaCheckInError` refuse une nouvelle arrivée dès que ce nom figure déjà dans `queueChecked`, `queueCalled` ou `queueDone`, même pour un autre rendez-vous du même jour. La liste « À venir » est pourtant construite par créneau.

**Impact :** second rendez-vous impossible à enregistrer dans cette session. Définir la règle métier : passages successifs, rendez-vous simultanés et protection contre doublons.

### P2 — Priorité urgente non visible dans la file

**Constaté dans le code.** La priorité du rendez-vous n’est pas recopiée dans la vue salle d’attente ; l’appel suivant prend la première entrée appelable selon l’ordre d’arrivée, indépendamment de la priorité. Il ne faut pas assimiler automatiquement un ordre de file à un triage médical.

**Recommandation :** rendre la priorité visible avec texte et prévoir une règle de traitement décidée par le cabinet ; ne jamais décider automatiquement d’une prise en charge clinique sans validation métier.

### P2 — Appel global et filtres

**Constaté dans l’interface.** La recherche et le filtre médecin limitent les listes « À venir » et « Salle d’attente », mais « Appeler le prochain patient » utilise toute la file ; le texte d’avertissement l’indique. Le panneau « Médecins et salles » reste global. Le fonctionnement peut néanmoins surprendre si le patient appelé est masqué.

**Recommandation :** choisir explicitement entre appel global et filtré ; conserver une explication proche de l’action et envisager une confirmation ou un nom visible avant appel. Garder les protections de permission et d’indisponibilité.

### P2 — Salles et disponibilité : modèle par médecin, pas par salle physique

**Constaté dans le code.** L’occupation est calculée par identifiant médecin. Deux médecins associés au même libellé de salle ne sont pas nécessairement considérés en conflit. L’état « Libre » dépend du statut d’équipe et des absences, pas de la vérification complète des horaires de travail courants. Les cartes proviennent des affectations de salles, et non nécessairement de tous les médecins actifs.

**Recommandation :** décider si une salle physique est une ressource exclusive, lui donner un identifiant stable et vérifier ses conflits. Séparer « médecin en service », « disponible selon horaires/absence » et « salle libre » ; éviter d’affirmer davantage que ce que les données permettent.

### P2 — Annonce vocale et confidentialité

**Constaté dans le code.** Le son est coupé par défaut et peut être désactivé ; lorsqu’il est activé, l’annonce énonce le nom complet et la salle à portée d’oreille. `speak` peut échouer ou ne pas être disponible sans retour utilisateur, alors que l’appel reste enregistré. Une annonce ultérieure annule la précédente.

**Recommandation :** choisir une politique de confidentialité validée (par exemple numéro de passage), expliquer la portée de l’annonce et signaler un éventuel échec sans annuler silencieusement l’appel. Tester avec de vrais navigateurs et périphériques audio.

### P3 — Textes et affordances

- L’état vide affirme « Tous les patients présents ont été appelés » même quand personne n’est jamais arrivé ; formulation neutre préférable.
- Le pied « Prochain rendez-vous » utilise la première réservation attendue du jour, y compris si son heure est déjà passée ; préférer « Premier rendez-vous encore attendu » ou distinguer retard et futur.
- Certaines raisons d’indisponibilité d’une arrivée sont portées par un `title` sur un bouton désactivé ; elles ne sont pas nécessairement accessibles au clavier ou au tactile. Prévoir une explication visible.
- Les boutons de lignes ont des cibles visuelles compactes ; un audit tactile manuel et lecteur d’écran reste nécessaire.
- « Récemment sortis » trie par heure prévue, non par heure réelle de sortie ; le sous-titre le précise, mais le titre peut suggérer l’inverse.

## Points positifs vérifiés

- Les patients attendus proviennent de l’Agenda du jour local ; les exemples sont identifiés. Une arrivée lie le créneau au dossier.
- Les rendez-vous avec arrivée enregistrée sont protégés contre des modifications incohérentes. Une annulation avant arrivée disparaît des attendus.
- Les absences sont signalées, les réservations conservées et les appels bloqués pendant l’indisponibilité actuelle ; les motifs d’absence ne sont pas affichés dans cette page.
- Les appels vérifient notamment permission, médecin, statut, absence et occupation ; un médecin ne peut pas appeler pour un autre médecin dans ce parcours.
- Un patient homonyme est refusé plutôt que fusionné silencieusement. Les détails et l’accès au dossier sont conditionnés par les permissions et l’identification.
- Recherche, filtre médecin, son coupé par défaut, adaptation aux tailles testées et confirmation de réinitialisation sont présents.

## Vérifications exécutées

- Reducer : `tools/waiting_audit_findings_test.ts` reproduit les deux premiers défauts P1 ; `tools/walk_in_reducer_test.ts`, `tools/agenda_today_seed_test.ts` et `tools/doctor_absence_test.ts` réussis.
- Navigateur : `waiting_sound_header_test.mjs`, `agenda_waiting_today_test.mjs`, `doctor_absence_ui_test.mjs` et `waiting_segmented_controls_test.mjs` réussis aux largeurs 320, 768 et 1440 px ; `doctor_absence_partial_ui_test.mjs` réussi. Les tests concernés incluent des contrôles axe ciblés, sans constituer un audit complet WCAG.
- `npx tsc --noEmit` et `git diff --check` réussis.
- Tests anciens non concluants : `waiting_patient_details_test.mjs` et `waiting_no_tooltips_test.mjs` cherchent des patients/exemples historiques qui ne sont plus la source de la file actuelle ; `waiting_doctor_filter_test.mjs` utilise le port 3000 en dur et n’a pas pu atteindre le serveur testé sur 3007. Ces échecs ne prouvent pas à eux seuls un défaut de production ; mettre les tests à jour avant de leur attribuer une couverture.
- Non couverts exhaustivement : vrais appareils audio, lecteurs d’écran, tous profils et permissions personnalisées, fuseaux et changement de jour dans tous les navigateurs, charge importante, fonctionnement multi-postes et scénarios de panne. Aucune conclusion sur la conformité réglementaire.

## Ordre conseillé

1. Corriger la synchronisation consultation/sortie et protéger la réinitialisation.
2. Migrer la file vers des identifiants de passage et de patient ; ajouter corrections individuelles et gestion des rendez-vous multiples.
3. Inclure les passages sans rendez-vous dans les sorties et définir la priorité, les filtres et les salles physiques avec le cabinet.
4. Clarifier disponibilité, messages vides et annonces vocales ; compléter tests d’accessibilité et de régression.
5. Avant toute utilisation réelle : architecture serveur sécurisée, persistance, synchronisation, audit et validation métier et réglementaire.

## Suivi des corrections appliquées

Depuis l’audit initial : les passages ont des identifiants indépendants du nom, la fin d’une consultation liée clôture le bon passage, les sorties incluent les patients sans rendez-vous, et une arrivée non appelée peut être retirée individuellement après confirmation. La réinitialisation globale n’est plus proposée et son reducer refuse les passages ou consultations actifs. Les rendez-vous successifs d’un patient sont possibles après clôture du précédent ; la priorité urgente est affichée sans automatiser le triage. L’interface précise les limites des disponibilités et des salles partagées ainsi que les risques des annonces vocales. Tests ajoutés : `waiting_passages_test.ts`, `waiting_passages_ui_test.mjs` ; les constats historiques ci-dessus décrivent l’état avant correction.

Depuis : les salles de même libellé normalisé sont bloquées lorsqu’elles sont occupées, le retour en attente après appel est proposé sous conditions, et l’annonce utilise un numéro de passage plutôt que le nom. Restent à construire : identité fiable des salles physiques (les libellés distincts ne sont pas rapprochés), traçabilité durable et corrections avancées (notamment réaffectation), puis architecture serveur, authentification, synchronisation et validation réglementaire. La page de démonstration ne remplace pas ces exigences.
