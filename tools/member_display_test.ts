import assert from 'node:assert/strict';
import {memberDisplayName,memberFullName} from '../lib/member-display';
const doc={id:'a',name:'Alexander Vance',role:'doctor' as const};
assert.equal(memberDisplayName(doc,'a'),'Dr. A. Vance (Vous)');assert.equal(memberDisplayName(doc,null),'Dr. A. Vance');assert.equal(memberFullName(doc),'Dr. Alexander Vance');
assert.equal(memberDisplayName({...doc,name:'Élodie Ben Salah'},null),'Dr. É. Ben Salah');assert.equal(memberDisplayName({...doc,name:'Dr. A. Vance'},null),'Dr. A. Vance');assert.equal(memberDisplayName({...doc,name:'Marie-Claire'},null),'Dr. Marie-Claire');assert.equal(memberDisplayName({...doc,role:'nurse'},'a'),'Alexander Vance (Vous)');console.log('OK présentation médecin et identité complète conservée');
