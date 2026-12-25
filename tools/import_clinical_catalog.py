#!/usr/bin/env python3
"""Convertit le catalogue clinique fourni sans enrichissement ni modification des champs."""
import csv, hashlib, json
from pathlib import Path
root=Path(__file__).resolve().parent.parent
source=root/'data/catalogue-clinique-import.csv'; target=root/'data/clinical-catalog-import.json'
headers=['type','identifiant','libellé','groupe','spécialités_indicatives','synonymes']
data=source.read_bytes()
with source.open(encoding='utf-8-sig',newline='') as f:
 reader=csv.DictReader(f,delimiter=';')
 if reader.fieldnames != headers: raise ValueError(f'En-têtes inattendus : {reader.fieldnames}')
 rows=list(reader)
if any(None in row or any(row[k] is None for k in headers) for row in rows): raise ValueError('Ligne mal formée')
if any(row['type'] not in ('Motif','Diagnostic') or not row['identifiant'] or not row['libellé'] for row in rows): raise ValueError('Type ou champ obligatoire invalide')
if len({row['identifiant'] for row in rows}) != len(rows): raise ValueError('Identifiants dupliqués')
target.write_text(json.dumps({'sha256':hashlib.sha256(data).hexdigest(),'rows':rows},ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
print(f"{len(rows)} entrées · SHA-256 {hashlib.sha256(data).hexdigest()}")
