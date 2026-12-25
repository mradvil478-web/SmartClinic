/** Résultats cliniques de session : validation depuis le dossier patient. */
if (process.argv[2]) process.env.TEST_URL = process.argv[2];
await import('./smartclinic_flows_audit.mjs');
