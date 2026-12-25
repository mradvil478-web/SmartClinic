# Audit SmartClinic — 16 décembre 2026

Branche : `arena/045b2d71-med` · base : `17216551382b40d1d4b30fa2599f35c0df9d1eab`.

## Synthèse et priorités

**P0 = blocage avant utilisation réelle ; P1 = correction importante ; P2 = amélioration ou vérification complémentaire.** Les constats de code et d’interface ci-dessous ont été corrigés sur la branche, sauf les limites explicitement signalées.

| Priorité | Constat | Statut et action |
| --- | --- | --- |
| **P0** | Le prototype n’a ni authentification réelle, ni autorisation serveur, ni stockage médical durable ; le mode réseau est une simulation. | **Limite non levée, hors démonstration.** Ne pas saisir de données réelles. Avant production : authentification, contrôle des droits côté serveur, stockage et journalisation durables, politique de conservation et de sécurité, tests d’intégration et validation clinique. |
| **P1** | La navigation et les règles d’accès n’étaient pas harmonisées. | **Corrigé.** Six entrées françaises avec icônes Lucide ; les vues Tableau de bord et Documents ont été supprimées, Agenda est l’ouverture initiale et Équipe est réservée au médecin responsable. La navigation et le reducer utilisent la même politique. Les membres archivés n’ont plus d’autorisations effectives. |
| **P1** | Certaines actions cliniques, documents et paramètres n’étaient pas protégées de façon homogène ; les droits de validation et de prescription n’étaient pas suffisamment restreints. | **Corrigé.** Modification des dossiers et rédaction des ordonnances réservées aux médecins autorisés ; validation des résultats réservée aux médecins ayant aussi la consultation des résultats. Les dépendances de droits sont cohérentes dans l’interface et le reducer ; les mutations sensibles vérifient l’acteur, le propriétaire et l’état de la consultation. Les contrôles restent côté client. |
| **P1** | Le dépôt générique « Ajouter des documents » pouvait réutiliser une cible implicite et conservait des fichiers et des affectations. | **Supprimé.** Fenêtre, entrées du dossier et des dialogues, état et actions de dépôt, pièces jointes et métadonnées associées retirés. Le scanner biologique distinct reste disponible depuis l’historique du dossier pour les médecins autorisés : lecture locale d’un PDF ou saisie manuelle, sans conserver le fichier. La validation exige des paires paramètre/résultat non vides et enregistre le médecin et l’horodatage ; une demande de biologie sans valeurs reste en attente. |
| **P1** | Titres, icônes, sélecteurs et états vides présentaient des incohérences d’accessibilité ; les titres des documents étaient tronqués sur mobile. | **Corrigé.** Un H1 visible par vue principale, hiérarchie H2/H3 harmonisée, `main` unique dans le shell, commandes nommées, icônes décoratives masquées et initiales du profil incluses dans son nom accessible. Les popovers de sélection sont nommés ; un état vide de liste fournit une option désactivée et lisible. Les titres et métadonnées des documents se replient sur mobile ; l’année est affichée, les recherches et les champs de validation sont plus accessibles. |
| **P2** | Statuts, dates, libellés et textes d’aide divergeaient entre les vues. | **Corrigé.** Jetons et badges partagés (`StatusBadge`, `ui-status.ts`) ; « Responsable », « Biologie », « Ordonnance », « Disponible », « À vérifier », « Consulté » harmonisés ; textes d’aide et tailles de fichiers en français. Les nouveaux résultats biologiques utilisent la date locale ; les exemples historiques restent identifiés. Aucune pièce fictive n’est préchargée et aucun dépôt générique ne subsiste. Les finances retombent sur toutes les dates si le mois courant est vide ; le comportement des factures de démonstration sans échéance est expliqué. |
| **P2** | Vérification manuelle et couverture de certains contextes. | **À poursuivre.** Tester avec lecteur d’écran, zoom réel à 200 %, navigateurs et appareils physiques, puis impressions et flux cliniques complets avant diffusion. Les composants `ClinicHoursSetting` et `AppointmentSlotSetting` ne sont pas montés dans les Paramètres actuels ; leur code a été revu, mais ils n’ont pas été présentés comme vues testées. Les catalogues importés ne sont pas validés cliniquement. |

## Vérifications réalisées

- **82 analyses navigateur actuelles** : 38 dans l’audit des vues principales et sélecteurs ouverts, 44 dans l’audit des parcours complémentaires, à **1440 × 900** et **390 × 900**, thème clair, mouvement réduit. **Zéro violation axe** (WCAG 2 A/AA, 2.1 A/AA, 2.2 AA et bonnes pratiques), **zéro débordement horizontal** et **exactement un H1 par analyse**. Les 38 analyses principales vérifient aussi l’absence de boutons sans nom et d’icônes décoratives non masquées : **zéro**.
- **Revenus individuels** : le mode mutualisé et ses réglages ont été retirés ; chaque paiement est attribué au médecin de la facture, y compris pour les remplaçants. L’audit ciblé et les tests sont décrits dans `AUDIT_REVENUS_INDIVIDUELS.md`.
- **Vues principales** : agenda, salle d’attente, patients, équipe, finances, paramètres, dossier et facturation du dossier, allergies/antécédents, traitement chronique, consultation et ses onglets, profil et validation biologique. Les sélecteurs ouverts du traitement, du motif et du diagnostic sont aussi contrôlés.
- **Parcours complémentaires** : salles, ordonnances, à propos et réseau des paramètres ; référentiels, analyses, médicaments, allergènes, constantes, actes, disponibilités, modèles d’ordonnance et de biologie, impression et statistiques du profil ; préconsultation, validation incomplète et PDF d’exemple biologique, tri de l’équipe, permissions et navigation infirmier.
- **Actes, allergènes et suppression de Documents** : audit dédié à 320, 390, 768, 858 et 1440 px, thèmes clair et sombre ; formulaire aligné et erreurs de doublon, 168 entrées réparties en 5 catégories, filtres, pagination, export CSV filtré, suppression du dépôt générique, validation manuelle et absence de pièces fictives initiales. Les historiques cliniques séparés restent disponibles.
- **Autres tests navigateur réussis** : navigation et Lucide ; paramètres et mouvement réduit ; facture liée et anti-doublon ; interface clair/sombre à 320, 390, 944 et 1440 px ; patients et finances clair/sombre à 320, 390, 768, 1024 et 1440 px ; champs facultatifs et doublons patients, sexe obligatoire, mode réseau et navigation historique.
- **Neuf suites TypeScript réussies** : audit métier dédié, dossiers partagés, médicaments actifs, accès principal à l’équipe, changement de profil, suspension de consultation, comparaisons biologiques, préservation des consignes et historique biologique antérieur.
- **Compilation et qualité** : `npm run build`, `npx tsc --noEmit` et `git diff --check` réussis. Les tests automatiques ne constituent pas une certification d’accessibilité ou une validation clinique.

## Reproduire

```bash
npm ci
npm ci --prefix tools
npm run dev -- --hostname 0.0.0.0 --port 3000
# Dans un autre terminal :
AWS_EXECUTION_ENV=AWS_Lambda_nodejs22.x node tools/smartclinic_page_audit.mjs
AWS_EXECUTION_ENV=AWS_Lambda_nodejs22.x node tools/smartclinic_flows_audit.mjs
AWS_EXECUTION_ENV=AWS_Lambda_nodejs22.x node tools/acts_catalog_documents_ui_test.mjs
npx tsx tools/smartclinic_business_audit_test.ts
npx tsc --noEmit
npm run build
git diff --check
```

Les scripts navigateur acceptent `TEST_URL` (défaut : `http://127.0.0.1:3000/`). Les données et captures générées sont ignorées par Git : `.work/smartclinic-audit/report.json`, `.work/smartclinic-audit/flows.json` et captures `1440-*.png` / `390-*.png` dans le même dossier. Les scripts et les corrections sont dans le dépôt ; aucun commit ni push n’a été effectué.
