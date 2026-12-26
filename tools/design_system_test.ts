import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Garde-fous du système de conception.
 *
 * Ces vérifications protègent des régressions silencieuses : une classe interpolée
 * dans une chaîne à guillemets doubles ne casse ni le typage ni le build, elle
 * produit simplement une classe littérale `${PILL_SECONDARY}` à l'écran.
 */

const ROOTS = ['app', 'components'];
const files: string[] = [];
const walk = (dir: string) => {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path);
    else if (path.endsWith('.tsx') || path.endsWith('.ts')) files.push(path);
  }
};
ROOTS.forEach(walk);
assert.ok(files.length > 100, `périmètre inattendu : ${files.length} fichiers`);

const read = (path: string) => readFileSync(path, 'utf8');
const sources = new Map(files.map((path) => [path, read(path)]));

/** 1. Aucune interpolation dans une chaîne entre guillemets doubles. */
const brokenInterpolation: string[] = [];
for (const [path, source] of sources) {
  source.split('\n').forEach((line, index) => {
    if (/className="[^"]*\$\{/.test(line)) brokenInterpolation.push(`${path}:${index + 1}`);
  });
}
assert.deepEqual(
  brokenInterpolation,
  [],
  `interpolation inerte dans une chaîne : ${brokenInterpolation.join(', ')}`,
);

/** 2. Les 35 filtres SVG morts ne reviennent pas. */
assert.equal(existsSync('components/Filters.tsx'), false, 'components/Filters.tsx est supprimé');
for (const [path, source] of sources) {
  assert.equal(/feConvolveMatrix/.test(source), false, `${path} ne déclare plus de filtre SVG mort`);
}

/** 3. Une seule pastille primaire : les chaînes canoniques n'existent que dans pill.tsx. */
const canonical = [
  'rounded-full bg-primary px-[14px] py-[8px] font-text text-label font-semibold text-white hover:brightness-125',
  'rounded-full bg-secondary px-4 text-label font-semibold text-navy hover:bg-secondary-hover',
  'rounded-full bg-destructive px-4 text-label font-semibold text-white',
];
for (const fragment of canonical) {
  for (const [path, source] of sources) {
    if (path.endsWith('ui/pill.tsx')) continue;
    assert.equal(source.includes(fragment), false, `${path} duplique la pastille : ${fragment.slice(0, 40)}…`);
  }
}
const pill = read('components/ui/pill.tsx');
for (const name of ['PILL_PRIMARY', 'PILL_SECONDARY', 'PILL_DANGER', 'PILL_GHOST', 'PILL_BASE', 'PILL_TONE', 'PILL_SEGMENT']) {
  assert.ok(pill.includes(`export const ${name}`), `pill.tsx exporte ${name}`);
}
assert.ok(pill.includes('clinical-touch'), 'la pastille porte la cible tactile');

/** 3 bis. Les invariants de pastille ne sont plus recopiés site par site. */
let composed = 0;
for (const [path, source] of sources) {
  if (path.endsWith('ui/pill.tsx')) continue;
  for (const match of source.matchAll(/className=\{`([^`]*)`\}/g)) {
    const value = match[1];
    if (value.includes('PILL_BASE') || value.includes('PILL_SEGMENT')) {
      composed += 1;
      for (const invariant of ['rounded-full', 'focus-visible:outline-2', 'clinical-touch']) {
        assert.equal(
          value.includes(invariant),
          false,
          `${path} recopie un invariant déjà porté par PILL_BASE : ${invariant}`,
        );
      }
    }
  }
}
assert.ok(composed >= 70, `composition base + tonalité attendue sur au moins 70 sites (${composed})`);

/** 3 ter. Rayons : les champs portent --radius-field, les surfaces leurs jetons. */
const fieldRadius = read('components/form.ts');
assert.ok(fieldRadius.includes('rounded-field'), 'FIELD : rayon de champ');
for (const [path, source] of sources) {
  assert.equal(/rounded-\[14px\]|rounded-\[12px\]/.test(source), false, `${path} : rayon de surface en dur`);
}

/** 4. Un seul rouge pour un rôle (jetons, plus de valeurs en dur). */
const forbidden = [
  'text-[#b42318]',
  'text-[#b4232a]',
  'bg-[#9b1c1c]',
  'border-[#c0392b]',
  'ring-[#c0392b]',
  'bg-[#f1f4f8]',
  'border-[#75808f]',
  'bg-[#eef2f7]',
  'hover:bg-[#e6ebf2]',
];
for (const needle of forbidden) {
  for (const [path, source] of sources) {
    assert.equal(source.includes(needle), false, `${path} réintroduit une valeur en dur : ${needle}`);
  }
}

/** 5. Le citron ne porte jamais de texte blanc (1,57:1). */
for (const [path, source] of sources) {
  for (const match of source.matchAll(/className=(?:"([^"]*)"|`([^`]*)`)/g)) {
    const value = match[1] ?? match[2] ?? '';
    if (value.includes('bg-lime')) {
      assert.equal(value.includes('text-white'), false, `${path} : texte blanc sur citron`);
    }
  }
}

/** 6. La règle tactile couvre les pointeurs hybrides et garde son échappatoire. */
const css = read('app/globals.css');
assert.ok(css.includes('(pointer: coarse), (any-pointer: coarse)'), 'pointeurs hybrides couverts');
assert.ok(css.includes('.compact-touch'), 'échappatoire documentée');
assert.ok(css.includes('--color-secondary-hover'), 'jeton de survol secondaire');
assert.ok(css.includes('--color-destructive-hover'), 'jeton de survol destructif');

/** 7. Les champs n'imposent plus 14 px au mobile (zoom iOS). */
const field = read('components/form.ts');
assert.ok(field.includes('text-[16px] sm:text-body'), 'FIELD : 16 px au mobile');
assert.ok(field.includes('aria-[invalid=true]:border-destructive'), 'FIELD : rouge unique');

/** 8. Variantes de pastille disponibles et employées. */
for (const name of ['PILL_TOGGLE', 'PILL_TOGGLE_ON', 'PILL_TOGGLE_OFF']) {
  assert.ok(pill.includes(`export const ${name}`), `pill.tsx exporte ${name}`);
}
for (const tone of ['primary', 'secondary', 'ghost', 'soft', 'outline', 'danger']) {
  assert.ok(pill.includes(`${tone}:`), `PILL_TONE.${tone} existe`);
}
const usesOutline = [...sources.values()].filter((s) => s.includes('PILL_TONE.outline')).length;
const usesToggle = [...sources.values()].filter((s) => s.includes('PILL_TOGGLE')).length;
assert.ok(usesOutline >= 8, `pastilles contour composées (${usesOutline} fichiers)`);
assert.ok(usesToggle >= 1, `bascules composées (${usesToggle} fichiers)`);

/** 9. Deux panneaux dès lg (1024) sur la Consultation et l'Agenda, pas à xl (1280). */
const consult = read('components/ConsultationWindow.tsx');
assert.ok(consult.includes('lg:flex-row'), 'Consultation : deux panneaux dès lg');
assert.equal(/xl:flex-row/.test(consult), false, 'Consultation : plus de seuil xl pour les panneaux');
assert.ok(consult.includes('lg:flex-[2_1_0%]') && consult.includes('lg:flex-[1_1_0%]'),
  'Consultation : colonnes 2fr / 1fr dès lg');
const agenda = read('components/ScheduleSection.tsx');
assert.ok(agenda.includes('lg:w-[232px]'), 'Agenda : rail de filtres dès lg');
assert.equal(/xl:w-\[232px\]/.test(agenda), false, 'Agenda : plus de rail à xl seulement');
assert.ok(/className="mt-3 flex min-h-0 min-w-0 flex-1 flex-col gap-3 lg:flex-row"/.test(agenda),
  'Agenda : rangée rail + grille dès lg');

/** 10. Salle d'attente : deux colonnes dès md (768), trois dès lg (1024). */
const waiting = read('components/WaitingSection.tsx');
assert.ok(/md:grid-cols-2[^\n]*lg:grid-cols-3/.test(waiting), 'Salle d’attente : 2 colonnes à md, 3 à lg');
assert.equal(waiting.includes('md:grid-cols-3'), false, 'Salle d’attente : plus de trois colonnes dès 768 px');
assert.ok(waiting.includes('md:col-span-2 lg:col-span-1'), 'Salle d’attente : les salles en pleine largeur à md');
const primaryWaiting = (waiting.match(/\$\{PILL_TONE\.primary\}/g) ?? []).length;
assert.ok(primaryWaiting >= 2, `Salle d’attente : « Arrivée » et « Appeler » en action primaire (${primaryWaiting})`);

/** 11. Agenda : les créneaux libres sont résumés en plages, heure par heure. */
const runs = read('lib/agenda-free-runs.ts');
assert.ok(runs.includes('RUN_SUMMARY_THRESHOLD'), 'plages libres : seuil nommé');
assert.ok(runs.includes('MAX_RUN_GAP_MINUTES'), 'plages libres : cadence maximale nommée');
assert.ok(agenda.includes('isSummarisedRun'), 'Agenda : les plages libres passent par le résumé');
assert.ok(agenda.includes('dayListItems('), 'Agenda : la liste du jour vient de lib/agenda-free-runs');

/** 12. L'action principale n'est plus recopiée : `PILL_PRIMARY_ON` / `PILL_PRIMARY_OFF`. */
for (const name of ['PILL_PRIMARY_ON', 'PILL_PRIMARY_OFF']) {
  assert.ok(pill.includes(`export const ${name}`), `pill.tsx exporte ${name}`);
}
const usesPrimaryOn = [...sources.entries()].filter(([, s]) => s.includes('PILL_PRIMARY_ON'));
assert.ok(usesPrimaryOn.length >= 4, `action principale composée (${usesPrimaryOn.length} fichiers)`);
const handWrittenPrimary = 'bg-primary text-[#f5fdff] hover:brightness-125';
for (const [path, source] of sources) {
  assert.equal(source.includes(handWrittenPrimary), false, `${path} recopie l’action principale marine`);
}
/* une bascule n'est pas une action principale : elle garde sa paire ON/OFF nommée */
assert.ok(read('components/PatientRecord.tsx').includes('suspendedConsults.length'),
  'Dossier patient : l’action dominante dépend de la consultation en attente');

/** 13. Reprendre prime sur créer : une seule tonalité primaire dans le bandeau du dossier. */
const record = read('components/PatientRecord.tsx');
assert.ok(/suspendedConsults\.length\s*\?\s*PILL_TONE\.secondary\s*:\s*PILL_TONE\.primary/.test(record),
  'Dossier patient : « Nouvelle consultation » s’efface quand une saisie est en attente');
assert.ok(/PILL_TONE\.primary\} min-h-\[40px\] px-\[14px\] text-label`}>Reprendre la saisie/.test(record),
  'Dossier patient : « Reprendre la saisie » porte la tonalité primaire');

/** 14. La couleur d'action est le teal, pas le navy : un seul jeton, aucune classe d'action marine. */
const cssTokens = read('app/globals.css');
assert.ok(cssTokens.includes('--color-primary: #057b86'), 'jeton d’action : teal #057b86');
assert.ok(cssTokens.includes('--color-navy: #0b1d2e'), 'navy aligné sur le rail de la référence (#0b1d2e)');
assert.ok(cssTokens.includes('--color-rail-active: #0aa3ae'), 'onglet actif du rail en teal vif');
for (const [path, source] of sources) {
  for (const banned of ['bg-navy', 'ring-navy', 'outline-navy', 'border-navy']) {
    assert.equal(source.includes(banned), false, `${path} : action marine (${banned})`);
  }
}
const usesPrimaryToken = [...sources.values()].filter((s) => /bg-primary|outline-primary|ring-primary/.test(s)).length;
assert.ok(usesPrimaryToken >= 40, `teal employé largement (${usesPrimaryToken} fichiers)`);

/** 15. Plus de citron : l'état positif passe au vert doux de la référence, AA sur son fond. */
assert.equal(cssTokens.includes('--color-lime'), false, 'jeton citron retiré');
assert.ok(cssTokens.includes('--color-status-success: #e6f5ee'), 'statut positif : fond vert doux');
assert.ok(cssTokens.includes('--color-status-success-ink: #1b7a52'), 'statut positif : encre #1b7a52 (AA)');
for (const [path, source] of sources) {
  for (const banned of ['bg-lime', 'text-lime', 'border-lime', '#aae009', '#315610', '#c6f067']) {
    assert.equal(source.includes(banned), false, `${path} : citron résiduel (${banned})`);
  }
}

console.log('OK design system : pastille unique, un seul rouge, jetons, tactile et champ 16 px');
