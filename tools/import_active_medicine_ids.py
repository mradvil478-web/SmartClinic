#!/usr/bin/env python3
"""Build the compact selection index from the supplied structured medicine catalogue."""
import json
from pathlib import Path
root = Path(__file__).resolve().parent.parent
source = json.loads((root / 'public/data/medicaments-product.json').read_text(encoding='utf-8'))
ids = [str(item['id']) for item in source['products'] if item.get('availability') == 'active']
if len(ids) != len(set(ids)):
    raise ValueError('Duplicate active medicine IDs')
(root / 'data/active-medicine-ids.json').write_text(json.dumps({'sourceSha256': source['sha256'], 'ids': ids}, ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf-8')
