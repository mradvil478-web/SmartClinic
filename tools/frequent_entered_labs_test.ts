import assert from 'node:assert/strict';
import {frequentEnteredLabs} from '../lib/lab-result-frequency';
const consults = [
  {id:'a', labComparisons:[{id:'1',testId:'AN0045',enteredBy:'m-1'},{id:'1',testId:'AN0045',enteredBy:'m-1'},{id:'2',testId:'AN0159',enteredBy:'m-2'}]},
  {id:'b', labComparisons:[{id:'3',testId:'AN0045',enteredBy:'m-1'},{id:'4',testId:'AN0159',enteredBy:'m-1'},{id:'5',testId:'bad',enteredBy:'m-1'}]},
];
assert.deepEqual(frequentEnteredLabs('m-1',consults).map(x=>[x.item.id,x.count]),[['AN0045',2],['AN0159',1]]);
assert.deepEqual(frequentEnteredLabs('m-2',consults).map(x=>[x.item.id,x.count]),[['AN0159',1]]);
assert.deepEqual(frequentEnteredLabs('m-3',consults),[]);assert.deepEqual(frequentEnteredLabs('',consults),[]);
console.log('OK résultats saisis par auteur, identifiant, déduplication et vide');
