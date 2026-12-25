import assert from 'node:assert/strict';
import { matchesSearchFields, normalizeSearchTerm } from '../lib/search-normalization';
import { DIAGNOSIS_CATALOG, diagnosisOptions } from '../lib/clinical-catalog';

/* Ligatures, accents et ordre des mots : la recherche reste indifférente à la casse et aux signes. */
assert.equal(normalizeSearchTerm('Œsophagite'), 'oesophagite');
assert.equal(normalizeSearchTerm('Æther'), 'aether');
assert(matchesSearchFields('reflux oesophag', ['Reflux gastro-œsophagien']));
assert(matchesSearchFields('k21 0', ['K21.0']));
assert(matchesSearchFields('gastro reflux', ['Reflux gastro-œsophagien']));
assert(!matchesSearchFields('reflux asthme', ['Reflux gastro-œsophagien']));
assert(matchesSearchFields('reflux digestif', ['Reflux', 'Digestif']));

/* Le diagnostic du catalogue reste trouvable par son identifiant et son libellé. */
const target = DIAGNOSIS_CATALOG.find(item => item.label === 'Reflux gastro-œsophagien') ?? DIAGNOSIS_CATALOG[0];
const option = diagnosisOptions('Médecine générale', [target.id]).find(item => item.id === target.id);
assert(option, target.id);
assert(option.meta.includes('identifiant du fichier'));
assert(option.keywords?.includes(target.id), 'identifiant dans les mots-clés');
assert(matchesSearchFields(target.id, [option.keywords ?? '']));
assert(matchesSearchFields(option.label, [target.label]));
assert(matchesSearchFields(target.label, [option.label]));
console.log('OK recherche normalisée, champs, identifiants et libellés');
