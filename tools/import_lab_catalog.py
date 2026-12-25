"""Convertit le CSV fourni en JSON de travail, sans déduire de données médicales."""
import csv
import hashlib
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
source = ROOT / 'data/catalogue-analyses-import.csv'
target = ROOT / 'data/lab-catalog-import.json'
expected = ['id', 'analyse', 'catégorie', 'abréviation_non_officielle', 'libellé_du_fichier', 'jeûne_indiqué_dans_le_catalogue', 'note', 'synonymes', 'unité', 'type_résultat']
with source.open(encoding='utf-8-sig', newline='') as file:
    reader = csv.DictReader(file, delimiter=';')
    if reader.fieldnames != expected:
        raise ValueError(f'Colonnes inattendues : {reader.fieldnames!r}')
    rows = list(reader)
if not rows or any(None in row or any(value is None for value in row.values()) for row in rows):
    raise ValueError('Fichier vide ou ligne CSV incomplète')
for key in ('id', 'analyse'):
    values = [row[key] for row in rows]
    if any(not value.strip() for value in values) or len(values) != len(set(values)):
        raise ValueError(f'Valeur vide ou doublon dans {key}')
if any(not row['catégorie'].strip() or not row['jeûne_indiqué_dans_le_catalogue'].strip() for row in rows):
    raise ValueError('Catégorie ou indication de jeûne manquante')
output = {'sha256': hashlib.sha256(source.read_bytes()).hexdigest(), 'rows': rows}
target.write_text(json.dumps(output, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
print(f'{len(rows)} analyses converties · SHA-256 {output["sha256"]}')
