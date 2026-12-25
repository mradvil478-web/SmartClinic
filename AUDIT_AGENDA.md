> **Suivi des corrections :** les constats ci-dessous décrivent l’audit initial. Dans le prototype, les rendez-vous passés sont désormais en lecture seule, les annulations futures sont conservées en session dans le dossier, les permissions et libellés de la grille ont été renforcés et la liste des patients attendus est désormais alimentée par les rendez-vous du jour de l’Agenda avec enregistrement d’arrivée contrôlé. Des rendez-vous exemples distincts sont ajoutés aux créneaux disponibles du jour, sans déplacer les historiques. L’appel de la file reste indexé par nom : les homonymes sont refusés. Les contraintes de production et les décisions métier (salles exclusives, transfert intermédecin, statuts complets et journal durable) restent ouvertes.

# Audit métier et technique de l’Agenda

**Périmètre :** prototype actuel, état local du navigateur, Agenda jour/semaine, réglages du cabinet et des médecins, rendez-vous dans le dossier patient, salle d’attente, permissions et accessibilité. Audit statique et tests ciblés sur le build local ; pas un audit de sécurité ou de conformité certifiant. Aucune donnée réelle utilisée.

## Synthèse

L’Agenda sait générer des créneaux individuels et bloquer les chevauchements médecin/patient dans les scénarios testés. En revanche, **il ne constitue pas un circuit de rendez-vous exploitable en production** : les rendez-vous sont volatils, la salle d’attente utilise un jeu de données distinct, les annulations détruisent l’entrée et certaines règles d’historique et de permissions sont incohérentes. Les actions ci-dessous sont classées par impact, pas par effort.

## Constatations prioritaires

### P0 — Historique passé modifiable ou supprimable

- **Confirmé au niveau du contexte :** une réservation passée peut être retirée de `scheduleBookings` ; une réservation passée peut aussi être remplacée par un créneau futur valide. Test reproductible : `tools/agenda_deep_audit_findings_test.ts`.
- **Parcours :** la fiche d’un rendez-vous autorise l’annulation et propose des déplacements vers des créneaux de la même semaine ; aucun contrôle de date du rendez-vous source n’interdit explicitement ces actions. Ainsi, pour un rendez-vous passé de la semaine courante, un créneau futur de cette semaine peut être proposé. Le déplacement remplace l’ancien créneau ; l’annulation supprime l’entrée. Voir `components/ScheduleSection.tsx:283-312`, `components/ScheduleAppointment.tsx` et `lib/dashboard-context.tsx:810-829`. Le type et la priorité d’une réservation passée peuvent également être modifiés.
- **Impact :** perte ou altération de l’historique, contraire à la conservation des rendez-vous historiques demandée. Une date passée n’établit pas à elle seule si le patient a été vu.
- **Recommandation :** empêcher, côté interface **et** au point central de validation, déplacement et annulation destructifs d’un rendez-vous passé. Définir séparément une procédure de correction tracée, si nécessaire. Une annulation future devrait changer un statut et conserver l’événement, plutôt que supprimer la réservation. Décider avec le cabinet si et comment corriger type/priorité après coup.

### P0 — Salle d’attente déconnectée de l’Agenda

- `components/WaitingSection.tsx:198-214,240-244` construit les visites attendues à partir de `dashboard.waiting.visits`, pas de `state.scheduleBookings`. L’enregistrement d’arrivée dans `lib/dashboard-context.tsx:2137` recherche aussi les visites de démonstration.
- **Conséquence déduite du code :** réserver, déplacer ou annuler dans l’Agenda ne met pas à jour la liste « À venir » ni son parcours d’arrivée. Les données présentes sur les deux écrans ne sont donc pas une source commune. L’affichage du tableau de démonstration ne prouve pas qu’un rendez-vous réel est attendu.
- **Recommandation :** relier les deux écrans à un identifiant stable de rendez-vous et de patient, avec états explicites et transitions contrôlées ; gérer les rendez-vous annulés/déplacés et les arrivées sans rendez-vous. Ne pas rapprocher par nom seul. Clarifier les permissions et les données minimales visibles dans chaque écran.

### P0 — Prototype non persistant et non sécurisé pour la production

- `DashboardProvider` utilise un état React en mémoire ; rechargement et sessions distinctes ne partagent ni réservations ni disponibilités. Identité, horloge et suivi sont locaux et non vérifiés. Aucune transaction serveur ne protège contre deux utilisateurs réservant simultanément. Le suivi affiche uniquement la dernière modification de la session et ne conserve pas les annulations.
- **Recommandation :** base persistante, identité authentifiée, permissions vérifiées côté serveur, contraintes atomiques de chevauchement, versions ou verrouillage concurrent, journal d’audit durable et sauvegardes. Ces éléments nécessitent conception et validation avant utilisation avec des données réelles.

### P1 — Permissions incohérentes entre les parcours

- La création depuis le dossier exige `schedule.view` et `schedule.book` ; l’action générique `scheduleBookings` ne vérifie que `schedule.book` (`lib/dashboard-context.tsx:730-746,810-815`). Test direct confirmé dans `tools/agenda_deep_audit_findings_test.ts`.
- Le dossier patient construit et affiche ses rendez-vous à partir de `scheduleBookings` (`components/PatientRecord.tsx:303,424,1051`) ; la fiche utilise `editable={can("schedule.book")}`. Un profil disposant de `records.view` et `schedule.book` sans `schedule.view` peut donc accéder à ce parcours de modification. Il faut d’abord décider explicitement si `records.view` autorise la lecture des rendez-vous du patient, puis faire respecter la même politique partout.
- Dans l’Agenda Jour et la fiche du rendez-vous, `patient.condition` est affiché aux personnes qui voient l’Agenda (`components/ScheduleSection.tsx:526-529`, `components/ScheduleAppointment.tsx`) sans contrôle distinct `records.view`. Selon le contenu, cela peut exposer une information clinique à un profil purement administratif ; décider du minimum nécessaire et masquer ou contrôler l’accès.
- Les permissions sont de toute façon client seulement : elles ne constituent pas une protection de production.

### P1 — Validation centrale incomplète pour la durée et résultat des actions

- L’interface crée normalement un rendez-vous avec la durée du médecin. Cependant, le réducteur générique accepte une nouvelle réservation d’une minute, bien qu’elle ne corresponde pas à la durée configurée : reproduction dans `tools/agenda_deep_audit_findings_test.ts`. `recordSlotAvailable` exige seulement une durée positive (`lib/record-appointment.ts:26-36`), et l’action générique lui transmet la durée fournie (`lib/dashboard-context.tsx:824-828`). Ce constat concerne une action interne construite artificiellement ; les tests n’ont pas montré de parcours normal permettant à l’utilisateur de choisir une minute.
- Les actions génériques remplacent tout le tableau de réservations. Une donnée périmée pourrait écraser une modification dans une architecture réellement concurrente. Les notifications de succès et la fermeture du dialogue suivent le `dispatch` sans accusé explicite du résultat (`components/ScheduleSection.tsx:246-257`, `components/RecordAppointmentDialog.tsx:68-76`). Un rejet tardif peut donc prêter à confusion ; aucun scénario multiutilisateur réel n’a été testé.
- **Recommandation :** commandes métier ciblées (créer, déplacer, modifier, annuler) et validation unique de la durée initiale, des permissions, du patient, du médecin et de la version ; signaler succès seulement après confirmation effective. Pour un déplacement, préserver la durée d’origine selon la règle approuvée.

### P1 — Conflit de salle non vérifié si la salle est une ressource exclusive

- La validation contrôle le médecin et le patient, pas la salle (`lib/record-appointment.ts:30-36`). Le test de constat montre que deux médecins affectés au même nom de salle peuvent être réservés simultanément.
- Il s’agit d’un **point métier à arbitrer**, pas nécessairement d’un défaut : si ces noms sont seulement des étiquettes ou si une salle peut être partagée, ne pas bloquer. Si une salle est une ressource exclusive, lui donner un identifiant stable et vérifier ses chevauchements.

### P1 — Accessibilité de la grille Semaine

- Le test complet `tools/agenda_patient_search_test.mjs` réussit à 320 px puis échoue au contrôle axe à 768 px avec `label-content-name-mismatch` sur des boutons de créneaux de la grille Semaine. Les libellés `aria-label` et le texte visible ne correspondent pas toujours (`components/ScheduleSection.tsx:675-740`).
- **Impact :** la commande vocale et les technologies d’assistance peuvent ne pas retrouver un élément à partir du texte visible. Le test ciblé du nouvel état vide passe, mais ne remplace pas l’audit complet de la grille.
- **Recommandation :** aligner les noms accessibles sur le texte visible tout en conservant date, médecin et contexte ; retester clavier, lecteur d’écran et axe sans réintroduire les infobulles supprimées à la demande.

## Autres limites et décisions métier

1. **Statuts incomplets.** L’Agenda ne suit pas une machine d’états « réservé / arrivé / en consultation / terminé / annulé / absent ». Le dossier indique prudemment « Date passée · statut non suivi ». Une échéance dépassée ne doit pas être interprétée comme une consultation terminée ou une absence. Définir les transitions et leurs autorisations avant de les implémenter.
2. **Changement de médecin.** Les créneaux générés sont liés à leur médecin ; la fiche filtre la sélection sur celui-ci (`components/ScheduleSection.tsx:774` et parcours dossier équivalent). Un transfert vers un autre médecin n’est donc pas proposé pour ces rendez-vous. Concevoir un transfert explicite vers un créneau compatible, en conservant l’identité et la trace du rendez-vous.
3. **Recherche de disponibilité depuis le dossier limitée à 30 jours** (`components/RecordAppointmentDialog.tsx:50-52`). Le texte le précise, mais « aucun créneau » ne signifie pas indisponibilité au-delà de cette fenêtre. Proposer une navigation de période si le métier le demande.
4. **Disponibilité récurrente simplifiée.** Une seule plage continue par jour ; pas de pause, jours fériés, congés, exceptions datées, remplacement, délais de préparation ou durée selon l’acte. Les horaires déclarés et l’intersection avec le cabinet ne garantissent pas la disponibilité réelle. Définir les besoins avant d’ajouter ces règles.
5. **Hors horaires et changements de configuration.** Les rendez-vous existants sont conservés si les horaires changent, ce qui évite leur disparition ; ils sont signalés hors horaires dans l’Agenda. Le message peut attribuer ce cas aux horaires du cabinet alors que l’origine peut être le planning du médecin ou son archivage. Distinguer les causes sans déclarer un rendez-vous automatiquement invalide.
6. **Notifications patient.** Aucun message ni rappel n’est envoyé ; la réservation depuis le dossier le précise. Toute notification future nécessite un canal, un consentement et des règles de confidentialité vérifiés.
7. **Horloge.** Comparaison en heure locale du navigateur à la minute ; à `09:00:59`, le créneau `09:00` est encore considéré comme réservable. Fuseau, changement d’heure, horaires de nuit et horloge autoritaire ne sont pas traités comme dans un système serveur. Les disponibilités n’acceptent pas les plages de nuit.
8. **Lisibilité et volume.** La grille utilise une hauteur calculée selon le plus petit écart entre créneaux et dispose d’un défilement horizontal sur mobile. Les tests couvrent des tailles usuelles, pas les très gros effectifs ou des milliers de créneaux. Ajouter des tests de charge et ergonomie réalistes.
9. **Aucune intégration clinique ou facturation automatique vérifiée.** Un rendez-vous ne doit pas être assimilé à une consultation, une facture ou une prise en charge. L’urgence est une priorité administrative distincte du type ; elle ne réalise aucun triage.

## Points vérifiés positifs

- Génération par médecin et par jour, durée individuelle, intersection des horaires du cabinet et fallback cabinet ; jours fermés exclus des nouveaux créneaux.
- Conservation à l’affichage des réservations historiques lorsque les horaires changent ; durée existante protégée contre une modification silencieuse dans le cas testé.
- Conflits médecin et patient par intervalles, fin exclusive, sélection d’un patient et interdiction de nouvelles réservations dans le passé au niveau de la validation commune.
- Navigation locale Jour/Semaine/Aujourd’hui, recherche patient nom/MRN et filtre Type combinés ; créneaux libres masqués pendant la recherche.
- Création d’un patient depuis l’Agenda séparée de la réservation ; type non présélectionné ; classification administrative séparée de la priorité.
- Dialogue de confirmation avant annulation ; suivi de session clairement qualifié, sans attribution inventée pour les anciens rendez-vous.

Ces résultats concernent les cas testés, pas toutes les combinaisons possibles.

## Vérifications exécutées

- `npx tsc --noEmit` et `git diff --check` : réussis.
- Tests métier `agenda_availability_audit_test.ts`, `agenda_doctor_slots_test.ts`, `appointment_tracking_test.ts` : réussis.
- Tests navigateur : recherche ciblée et état vide, navigation de date, génération/réservation, disponibilité et durée médecin, classification, création patient, suivi, absence d’infobulles Semaine : réussis à 320/1440 px, et à 768 px pour les scripts qui l’incluent.
- Confirmation d’annulation : réussie avec une copie temporaire du test existant, adaptée au port local 3007 et à une date de démonstration fixe ; le script d’origine utilise le port 3000 en dur.
- `agenda_patient_search_test.mjs` : **échec axe à 768 px**, `label-content-name-mismatch` en vue Semaine. Les assertions fonctionnelles précédentes et le cas 320 px passent.
- `tools/agenda_deep_audit_findings_test.ts` : tests de reproduction des limites constatées, sans correction métier. Ils confirment les comportements actuels, pas leur acceptabilité.
- Le build de production utilisé est celui généré lors du travail précédent ; pas de déploiement externe ni test multiutilisateur, de persistance serveur, de lecteur d’écran réel ou de conformité réglementaire dans cet audit.

## Ordre recommandé

1. Préserver l’historique passé et remplacer les suppressions destructives par un modèle de statuts et d’événements, après validation des règles métier.
2. Harmoniser permissions et confidentialité, puis aligner les libellés accessibles de la grille.
3. Unifier Agenda et salle d’attente sur des identifiants stables et des transitions testées ; définir la règle de salle et le transfert entre médecins.
4. Centraliser les commandes et leurs validations, avec résultat explicite et tests de courses/rejets.
5. Avant toute production : persistance, identité, contrôle serveur, transactions, journal d’audit, tests de charge et validation clinique/organisationnelle.
