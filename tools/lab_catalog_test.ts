import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import source from '../data/lab-catalog-import.json';
import { LAB_CATALOGUE, LAB_CATEGORIES, LAB_CATALOG_SOURCE_SHA256, matchesLabSearch } from '../lib/lab-catalog';
import { labCatalogCsv } from '../lib/lab-catalog-csv';
assert.equal(createHash('sha256').update(readFileSync('data/catalogue-analyses-import.csv')).digest('hex'), LAB_CATALOG_SOURCE_SHA256);
assert.equal(LAB_CATALOGUE.length, 398);
assert.equal(LAB_CATEGORIES.length, 21);
assert.equal(new Set(LAB_CATALOGUE.map(x=>x.id)).size, 398);
for (const [i, item] of LAB_CATALOGUE.entries()) {
 const row=source.rows[i];
 assert.deepEqual(item, {id:row.id,name:row.analyse,category:row.catégorie,abbreviation:row.abréviation_non_officielle,sourceLabel:row.libellé_du_fichier,fastingLabel:row.jeûne_indiqué_dans_le_catalogue,note:row.note,unit:row.unité,resultType:row.type_résultat,synonyms:row.synonymes.split('|').map(s=>s.trim()).filter(Boolean)});
 for (const q of [item.id, item.name, item.abbreviation, item.sourceLabel, ...item.synonyms].filter(Boolean)) assert(matchesLabSearch(item,q), `${item.id}: ${q}`);
}
assert.equal(LAB_CATALOGUE.find(x=>x.id==='AN0215')?.note, 'Masquer par défaut.');
assert(!LAB_CATALOGUE.some(x=>x.name==='Bilan lipidique'));
const csv=labCatalogCsv(); assert(csv.startsWith('\uFEFF"id";"analyse";"catégorie"')); assert.equal(csv.split('\r\n').length,400); assert(csv.includes('AN0215'));
console.log('OK catalogue importé, champs, recherche, catégories et export');

assert.equal(LAB_CATALOGUE.find(x=>x.id==='AN0045')?.unit,'%');
assert.equal(LAB_CATALOGUE.find(x=>x.id==='AN0045')?.resultType,'Numérique');
assert.equal(LAB_CATALOGUE.find(x=>x.id==='AN0083')?.resultType,'Texte');
assert(csv.split('\r\n')[0].endsWith('"unité";"type_résultat"'));

const counts = (type:string) => LAB_CATALOGUE.filter(item=>item.resultType===type).length;
assert.deepEqual([counts('Numérique'),counts('Positif/Négatif'),counts('Texte')],[233,91,74]);
assert.equal(LAB_CATALOGUE.filter(item=>!item.unit).length,165);
