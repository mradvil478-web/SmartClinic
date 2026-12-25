import assert from 'node:assert/strict';
import { adultReferenceEligible, recordedLocalDay, localCalendarDay } from '../lib/patient-age';
import { reading, readings, tally, NO_VITALS, judgeBmi } from '../lib/vitals';
import { initialState } from '../lib/dashboard-context';
const template=initialState.patients.find(p=>p.id==='p-1')!;
const person=(born?:string)=>({...template,id:'age-safety-test',born});
const now=localCalendarDay(); const year=Number(now.slice(0,4)); const monthDay=now.slice(4);
const eighteenth=`${year-18}${monthDay}`;const nineteenth=`${year-19}${monthDay}`;const seventeenth=`${year-17}${monthDay}`;
assert(adultReferenceEligible(person(eighteenth),now));assert(!adultReferenceEligible(person(seventeenth),now));
assert(!adultReferenceEligible(person(eighteenth),`${year-1}${monthDay}`));
assert(!adultReferenceEligible(person(undefined),now));assert(!adultReferenceEligible(person('invalid'),now));assert(!adultReferenceEligible(person('2999-01-01'),now));assert(!adultReferenceEligible(person(nineteenth),undefined));assert(!adultReferenceEligible(undefined,now));
assert.equal(recordedLocalDay('not-a-date'),undefined);assert.equal(recordedLocalDay('2025-02-30T12:00:00.000Z'),undefined);assert(recordedLocalDay(new Date().toISOString()));
const v={...NO_VITALS,bp:'100/60',pulse:'130',weight:'60',height:'160'};
for(const key of ['bp','pulse','weight'] as const){assert.equal(reading(key,v[key]).level,'none');assert.equal(reading(key,v[key]).range,'');}
assert.equal(reading('pulse','130',true).level,'danger');assert.equal(readings(v,false).bp.range,'');assert.equal(tally(v,false).out.length,0);assert.equal(tally(v,false).worst,'none');assert.equal(tally(v,false).referenceAvailable,false);
assert.equal(judgeBmi('30').level,'none');assert.notEqual(judgeBmi('30',true).level,'none');assert.equal(v.pulse,'130');
console.log('OK âge exact, dates inconnues, frontières 18 ans, constantes et IMC sans seuil pédiatrique');
