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
  'rounded-full bg-navy px-[14px] py-[8px] font-text text-label font-semibold text-white hover:brightness-125',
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

console.log('OK design system : pastille unique, un seul rouge, jetons, tactile et champ 16 px');
