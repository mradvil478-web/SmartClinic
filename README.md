# SmartClinic

Interface de gestion d’un cabinet médical, conçue avec Next.js, React, TypeScript et Tailwind CSS. L’application propose des vues adaptées aux médecins et aux infirmiers : agenda, salle d’attente, dossiers patients, consultations, facturation et paramètres du cabinet.

## Démarrer le projet

Prérequis : Node.js et npm.

```bash
npm install
npm run dev
```

Ouvrir ensuite <http://localhost:3000>. Pour vérifier la version de production :

```bash
npm run build
npm start
```

## Profils de l’équipe

Le prototype s’ouvre directement sur l’**Agenda**, sous le profil du **Dr Alexander Vance**, sans écran de connexion. SmartClinic modélise deux profils : **médecin** et **infirmier**. Les données de départ comprennent deux médecins et un infirmier. Le médecin responsable dispose des autorisations de gestion du cabinet ; les autorisations des autres membres dépendent de leur profil et des permissions accordées.

## Fonctionnalités principales

- **Agenda** : rendez-vous et disponibilités de l’équipe.
- **Salle d’attente** : suivi des arrivées et prise des constantes avant consultation.
- **Patients** : dossiers, antécédents, allergies, diagnostics et traitements.
- **Consultation** : notes, prescriptions, examens de biologie et d’imagerie.
- **Profil médecin** : actes et tarifs personnels, validation des montants et protection des brouillons ; catalogue commun de 168 allergènes et substances, organisé par catégorie et famille, avec synonymes et export CSV filtré. Le référentiel reste non exhaustif et non validé cliniquement.
- **Résultats biologiques** : le médecin autorisé peut vérifier et valider les valeurs depuis l’historique du dossier, par saisie manuelle ou lecture d’un PDF. Le fichier sert uniquement à l’extraction locale ; il n’est pas conservé. Le dépôt générique « Ajouter des documents » et la vue « Documents » ont été retirés ; aucun document fictif n’est préchargé. Les historiques cliniques séparés restent disponibles.
- **Équipe** : gestion des profils, des disponibilités, des photos et des autorisations.
- **Finances** : factures et paiements de démonstration, avec revenus individuels par médecin. Chaque règlement est attribué au médecin indiqué sur la facture ; aucun transfert au titulaire d’un remplaçant. L’onglet **Dépenses** est partagé : tous les médecins actifs peuvent créer une dépense et attribuer un montant distinct à un ou plusieurs médecins du cabinet.
- **Paramètres** : informations du cabinet, attribution des salles, préférences d’ordonnance et de démonstration, et informations sur cette version. Les horaires et la durée individuels restent dans Mon profil.

## Architecture

- `app/` : configuration Next.js, mise en page, styles globaux et état de chargement.
- `components/` : écrans, formulaires, dialogues et composants d’interface.
- `lib/mock-data.ts` : modèles typés et données initiales.
- `lib/dashboard-context.tsx` : état partagé et reducer des interactions de l’application.
- `public/assets/` : polices et images de démonstration.

## Données et sécurité

Cette version est un prototype côté client : l’accès direct au profil du Dr Alexander Vance ne vérifie aucune identité et ne doit pas être utilisé en production avec des données réelles. Les données de démonstration et les modifications de session sont gérées dans l’état React; elles ne constituent pas un stockage médical persistant ni un système d’authentification ou d’autorisation de production. Ne pas y saisir de données réelles de patients.

## Technologies

- Next.js 15 et App Router
- React 19 et TypeScript
- Tailwind CSS 4

### Ordonnances et dossiers partagés

Les dossiers sont communs au cabinet : leur consultation est activée par défaut pour les médecins et désactivée par défaut pour les infirmiers. Elle peut être accordée ou retirée individuellement ; la modification du dossier reste réservée aux médecins autorisés et nécessite aussi le droit de consultation. Ces contrôles sont une démonstration côté client, sans authentification ni protection serveur.

Dans **Paramètres → Ordonnances**, seules des images sont utilisées pour l’en-tête et le pied de page. Les deux images transparentes proposées sont une capture fixe du modèle de démonstration du Dr Alexander Vance : elles ne suivent pas les changements de coordonnées ni le médecin sélectionné. Vérifiez ou remplacez chacune avant impression. Les imports PNG, JPEG ou WebP (2 Mo maximum chacun) restent uniquement en mémoire et sont perdus au rechargement ; aucune donnée patient réelle ne doit être utilisée.

L’audit approfondi des paramètres, des permissions et des impressions est documenté dans [AUDIT_PARAMETRES.md](./AUDIT_PARAMETRES.md).

### Dépenses du cabinet

Dans **Finances → Dépenses**, chaque médecin actif peut consulter le journal partagé et créer une dépense, même s’il n’a pas l’accès aux factures. Le créateur peut attribuer des montants à lui-même ou à tout autre médecin actif, y compris le médecin responsable et les remplaçants. Les parts sont en dinars entiers et leur somme doit égaler le montant total ; la répartition égale est facultative et les éventuels dinars restants sont attribués aux premières lignes. Exemple : un loyer de 6 000 DA peut être réparti en 2 000 DA entre trois médecins. Les charges par médecin sont distinctes des revenus des factures. Les données restent en mémoire pour la session de démonstration.
