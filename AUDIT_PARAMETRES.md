# Audit approfondi — Paramètres

Branche `arena/045b2d71-med` · base `17216551382b40d1d4b30fa2599f35c0df9d1eab` · 16 décembre 2026.

## Périmètre

- Les cinq onglets : **Cabinet**, **Salles de consultation**, **Ordonnances**, **À propos** et **Mode réseau** (réservé au médecin responsable).
- Accessibilité, navigation et focus clavier, validation des champs, brouillons, permissions, état partagé, réinitialisation, responsive, thème clair/sombre et mouvement réduit.
- Propagation vers le profil médecin, la salle d’attente, les ordonnances et les demandes de bilan. Les horaires et la durée de rendez-vous restent dans **Mon profil → Horaires de travail** ; le format, l’encre et la pagination restent dans **Mon profil → Affichage et impression**.

## Corrections

| Zone | Constat et correction |
| --- | --- |
| Onglets | Chaque onglet possède désormais un panneau cible présent dans le DOM, correctement lié par `aria-controls` et `aria-labelledby`. Les panneaux inactifs sont cachés et ne montent pas leurs formulaires. Le panneau actif est focusable ; Tab, flèches, Home et End sont vérifiés. |
| Cabinet | Téléphone et e-mail ont des types et autocomplétions adaptés, des limites et une validation côté interface et reducer. Les champs valides sont enregistrés en session ; une saisie invalide ne remplace pas la dernière valeur valide, même après sélection et effacement du champ. Entrée confirme, Échap restaure une saisie invalide, et la navigation ou le changement d’onglet demande confirmation avant abandon. |
| Spécialités | Normalisation des espaces, dédoublonnage insensible à la casse et aux accents, longueur limitée et message explicite pour les doublons ou valeurs invalides. Les options déjà sélectionnées ne sont pas proposées deux fois. |
| Salles | Longueur maximale et validation des noms ; le texte saisi est conservé, tandis que les comparaisons ignorent casse et espaces répétés. Les salles partagées sont signalées et la modification/réinitialisation est bloquée si elle affecte une prise en charge. Le profil affiche maintenant « Aucune salle de consultation attribuée » lorsqu’une salle est vide. |
| Ordonnances | Le numéro reste strictement supérieur aux numéros déjà attribués, avec protection des brouillons invalides. La séquence bloque l’émission au-delà du dernier numéro sûr configurable, sans débordement ni doublon. Le libellé renvoie au vrai onglet **Affichage et impression**. |
| Images | Import PNG/JPEG/WebP limité à 2 Mo et 20 mégapixels ; vérification du type déclaré, de la signature et du décodage. Les images externes, les formats non autorisés et les données malformées sont refusées. Les imports en cours sont annulés si l’onglet est quitté ou si le même import est remplacé/rétabli ; les commandes respectent directement l’autorisation de gestion. |
| Permissions | `settings.manage` protège les mutations du cabinet, des salles, des images, de la numérotation et des préférences globales d’impression/pagination. La langue d’appel et le mode réseau restent réservés au médecin responsable actif, même si un autre médecin reçoit `settings.manage`. L’attribution et le retrait du droit sont vérifiés dans l’interface et le reducer. |
| Mode réseau | Un seul bouton radio dans l’ordre Tab ; flèches, Home, End, Espace et Entrée fonctionnent. Les descriptions sont reliées aux options et le changement est annoncé. Le choix ne démarre aucun serveur et ne crée aucun compte. |
| Ville et profil | La ville configurée est propagée au profil et aux dates d’ordonnance/bilan. Une ville vide affiche « Date : » au lieu d’une virgule orpheline. Les coordonnées vides du profil ont des libellés de secours. |

## Vérifications réussies

- **Audit dédié** : `tools/settings_deep_ui_test.mjs` à **320, 390, 768 et 1440 px**, thème clair et sombre, avec axe, débordement horizontal, noms accessibles, focus, saisies invalides, abandon/continuation, profil, salles, images, numérotation, langue et réseau. Le parcours séparé de délégation/retrait des permissions a également réussi à 1440 px.
- **Matrice accessibilité** : `tools/settings_full_audit_test.mjs`, **10 combinaisons** (320/390/768/1024/1440 × clair/sombre), tous les onglets ; `tools/settings_about_scroll_test.mjs`, **10 combinaisons**, dont défilement clavier à 550 px de hauteur. Zéro violation axe dans ces audits.
- **Parcours complémentaires** : `settings_tabs_integration_test.mjs` (clavier et mouvement réduit), `settings_network_ui_test.mjs`, `settings_rooms_profile_test.mjs`, `settings_display_notifications_test.mjs`, `shadcn_specialties_select_test.mjs`, `settings_pagination_integration_test.mjs`, `profile_print_preferences_test.mjs`, `letterhead_compact_info_test.mjs` et `prescription_sequence_ui_test.mjs`.
- **Images et impressions** : `prescription_letterhead_test.mjs`, **10 combinaisons** et PDF clinique avec image importée, niveaux de gris et ville `Sétif` ; `settings_city_print_test.mjs`, bilan avec `Sétif` et bilan sans ville. PNG, JPEG et WebP, signature falsifiée, taille excessive et dépassement de 20 mégapixels sont couverts.
- **État et permissions** : `settings_deep_reducer_test.ts`, `prescription_sequence_reducer_test.ts`, `print_settings_permissions_test.ts` et `smartclinic_business_audit_test.ts` réussis. Les limites de séquence et le refus d’émission après épuisement sont testés.
- **Régression générale** : `smartclinic_page_audit.mjs` (**38 vues**) et `smartclinic_flows_audit.mjs` (**44 vues**) à 390 et 1440 px ; **zéro violation axe**, **zéro débordement horizontal**, un H1 par vue et aucun bouton sans nom dans l’audit principal.
- **Qualité** : `npm run build`, `npx tsc --noEmit` et `git diff --check` réussis.

## Limites conservées

- Prototype côté client : aucune authentification réelle, autorisation serveur, synchronisation réseau ni stockage médical durable. Les réglages et images importées sont perdus au rechargement.
- Les images par défaut restent les captures fixes de démonstration du Dr Alexander Vance ; elles ne suivent pas les coordonnées du cabinet ni le médecin sélectionné. Vérifiez ou remplacez-les avant impression.
- L’audit automatique ne remplace pas un test avec lecteur d’écran, zoom réel à 200 %, navigateurs/appareils physiques ou une validation clinique. Aucun commit ni push n’a été effectué.
