"""Read the current procurement price sheet for exact inventory SKU matches."""
from collections import defaultdict
from decimal import Decimal, InvalidOperation
import re
import unicodedata

from prepare_data import clean, read_file


def read_purchase_costs(root, inventory):
    folder = root / '采购成本'
    files = [p for p in folder.glob('*.xlsx') if not p.name.startswith('~$')]
    if not files:
        return None
    path = max(files, key=lambda p: (p.stat().st_mtime_ns, p.name))
    sheets = read_file(path)
    fields = {'仓库sku', '采购单价', 'currency'}
    current_sheets = [name for name, rows in sheets.items()
                      if re.fullmatch(r'20\d{2}(0[1-9]|1[0-2])', name)
                      and rows and fields <= rows[0].keys()]
    if not current_sheets:
        return {'source': path.name, 'sheet': '', 'bySku': {},
                'note': '未找到名称为 YYYYMM 且含仓库SKU、采购单价及币种的采购表。'}
    sheet = max(current_sheets)

    def sku_key(value):
        return unicodedata.normalize('NFKC', clean(value)).upper()

    sku_groups = defaultdict(set)
    for row in inventory:
        sku_groups[sku_key(row['sku'])].add(row['sku'])
    prices = defaultdict(set)
    for row in sheets[sheet]:
        key = sku_key(row.get('仓库sku'))
        if key not in sku_groups:
            continue
        try:
            price = Decimal(clean(row.get('采购单价')))
        except InvalidOperation:
            price = None
        currency = clean(row.get('currency')).upper()
        if not currency or price is None or not price.is_finite() or price < 0:
            prices[key].add(None)
        else:
            prices[key].add(('CNY' if currency in {'RMB', 'CNY', '人民币'} else currency, price))

    matched = {}
    ambiguous = 0
    for key, variants in prices.items():
        if len(variants) != 1 or len(sku_groups[key]) != 1 or None in variants:
            ambiguous += len(sku_groups[key])
            continue
        currency, price = next(iter(variants))
        matched[next(iter(sku_groups[key]))] = {'currency': currency, 'unitCost': float(price)}
    return {'source': path.name, 'sheet': sheet, 'bySku': matched, 'unresolvedSKUs': ambiguous}
