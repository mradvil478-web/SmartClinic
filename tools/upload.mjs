/** Le dépôt générique a été supprimé ; contrôle de l’absence et du scanner clinique distinct. */
if (process.argv[2]) process.env.TEST_URL = process.argv[2];
await import('./smartclinic_flows_audit.mjs');
