# Audit — revenus individuels par médecin

Branche : `arena/045b2d71-med` · base : `17216551382b40d1d4b30fa2599f35c0df9d1eab` · 16 décembre 2026.

## Règle retenue

- **Un seul système : « Individuels par médecin ».** Chaque paiement est intégralement attribué au médecin indiqué sur la facture. Le médecin qui encaisse ne devient pas bénéficiaire parce qu’il a enregistré le paiement.
- Un médecin remplaçant reçoit les paiements de ses propres factures. Le médecin titulaire qu’il remplace ne reçoit aucune part. Le rattachement du remplaçant est conservé à titre informatif, comme il était lors de la création de la facture.
- Chaque règlement conserve son identifiant, son montant, sa date, son mode lorsqu’il est connu et l’attribution individuelle. Le solde restant est attribué au même médecin au prochain paiement. Les paiements antérieurs restent inchangés lors d’un règlement ultérieur.
- Les anciennes factures avec un total payé mais sans historique voient ce montant matérialisé lors de la consultation de l’historique ou d’un nouveau paiement ; la date et le mode sont repris uniquement s’ils sont connus. Si une ancienne attribution mutualisée est rencontrée, elle est normalisée au médecin de la facture : aucun revenu n’est transféré au titulaire. Un identifiant médecin inconnu reste « Médecin non attribué » ; il n’est pas réattribué au médecin responsable. Les médecins archivés restent identifiables dans les revenus.
- Le panneau Finances est informatif : aucun choix de mode, pourcentage, bénéficiaire de reliquat ni bouton d’enregistrement des règles. L’action et l’état de configuration mutualisée ont été supprimés du code. Les regroupements par acte ou par médecin restent des vues du journal, pas des politiques de répartition.

## Parcours vérifiés

| Zone | Vérification |
| --- | --- |
| État et types | `REVENUE_MODE` est exclusivement `individual` ; une allocation contient exactement un bénéficiaire et le montant entier du paiement. Les anciens réglages et l’ancienne action ne sont plus pris en charge. |
| Consultation et facture | Une seule facture par consultation, rattachée au médecin de la consultation ; les paiements atomiques sont attribués au même médecin. La création et l’encaissement restent deux permissions distinctes. |
| Paiement | Montant entier positif, limité au solde ; méthode et date requises. Les paiements partiels successifs, le règlement final, les doublons et l’absence d’autorisation sont couverts. |
| Historique | Sommes, identifiants uniques, dates et modes connus ; anciennes factures sans historique et historiques incomplets ; ancien mode mutualisé normalisé ; médecin inconnu conservé séparément. |
| Interface | Le panneau affiche la politique sans commandes ; le bénéficiaire apparaît dans le paiement et l’historique de facture. Le regroupement par médecin se met à jour sans modifier les autres médecins. Le changement de profil conserve Finances lorsque ce profil y a accès. |

## Validation effectuée

- `npx tsx tools/revenue_allocation_test.ts` : remplaçant, titulaire, collecteur distinct, infirmier autorisé/non autorisé, paiements partiels, archivage, soldes et anciennes données.
- `npx tsx tools/consultation_encaissement_test.ts`, `npx tsx tools/billing_collect_permission_test.ts` et `npx tsx tools/replacement_doctor_test.ts` : permissions, validation des montants, factures et rattachement des remplaçants.
- `AWS_EXECUTION_ENV=AWS_Lambda_nodejs22.x node tools/individual_revenue_ui_test.mjs` : **8 combinaisons**, 320/390/768/1440 px × clair/sombre. Zéro violation axe (WCAG 2 A/AA, 2.1 A/AA, 2.2 AA et bonnes pratiques) et zéro débordement horizontal. Vérifie notamment les totaux Vance `46 500 DA`, Bennett `0 DA` puis `1 000 DA` après un paiement sur `INV-2026-0131`, et « Médecin non attribué » `13 000 DA` inchangé.
- `AWS_EXECUTION_ENV=AWS_Lambda_nodejs22.x node tools/individual_revenue_replacement_ui_test.mjs` : parcours de bout en bout à 390 et 1440 px. Le remplaçant Samira Testeur crée une facture de `4 000 DA`, encaisse `1 500 DA` ; le titulaire Alexander Vance encaisse ensuite `2 500 DA`, sans recevoir de part. Le total du remplaçant passe à `4 000 DA`, celui du titulaire reste `46 500 DA`, et l’historique indique uniquement le remplaçant pour les deux paiements.
- Les suites navigateur `tools/{finances_full_audit_test,finances_integration_test,finance_period_payment_test,finances_pagination_ui_test,consultation_billing_test,consultation_encaissement_ui_test,patient_invoice_payment_test,patient_invoice_dialog_test,accessibility_billing_forms_test}.mjs` ont été exécutées avec succès. Les audits généraux `tools/{smartclinic_page_audit,smartclinic_flows_audit}.mjs` ont également été exécutés avec succès (84 analyses, zéro violation axe, zéro débordement, un H1 par vue).
- `npm run build`, `npx tsc --noEmit` et `git diff --check` réussis. Les captures ciblées sont dans `.work/revenue-audit/` (ignoré par Git).

## Limites

Le prototype n’a pas de stockage durable, de paiement bancaire réel ni d’autorisation serveur. Les données sont celles de la session de démonstration. L’audit automatique ne remplace pas une validation comptable, une vérification avec lecteur d’écran ou des tests sur appareils physiques.
