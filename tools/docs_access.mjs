/** Accès aux résultats cliniques de session, sans dépôt générique ni vue Documents. */
if (process.argv[2]) process.env.TEST_URL = process.argv[2];
await import('./smartclinic_flows_audit.mjs');
