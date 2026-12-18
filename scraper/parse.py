"""קורא PriceFull ו-PromoFull (פורמט שקיפות מחירים) ומחזיר רשימות פשוטות כ-JSON."""
import json, sys, xml.etree.ElementTree as ET
from datetime import datetime

def t(e, k):
    v = e.findtext(k)
    return v.strip() if v else ''

def prices(path):
    out = []
    for it in ET.parse(path).getroot().iter('Item'):
        try:
            p = float(t(it, 'ItemPrice') or 0)
        except ValueError:
            continue
        out.append({
            'code': t(it, 'ItemCode'), 'name': t(it, 'ItemName'), 'man': t(it, 'ManufactureName'),
            'qty': t(it, 'Quantity'), 'unit': t(it, 'UnitQty'), 'w': t(it, 'bIsWeighted') == '1',
            'p': p, 'up': t(it, 'UnitOfMeasurePrice'), 'type': t(it, 'ItemType'),
            'last': t(it, 'LastSaleDateTime') or t(it, 'PriceUpdateTime'),
        })
    return out

def promos(path, now):
    """רק מבצעים פעילים, לכל הלקוחות, לא קופון, הנחה על פריט בודד או 'X ב-Y'."""
    out = []
    for pr in ET.parse(path).getroot().iter('Promotion'):
        club = t(pr, 'ClubID')
        if not club.startswith('0'):
            continue
        if t(pr, 'AdditionalIsCoupon') == '1':
            continue
        try:
            s = datetime.fromisoformat(t(pr, 'PromotionStartDateTime')[:19])
            e = datetime.fromisoformat(t(pr, 'PromotionEndDateTime')[:19])
        except ValueError:
            continue
        if not (s <= now <= e):
            continue
        items = list(pr.iter('PromotionItem')) or list(pr.iter('Item'))
        for pi in items:
            out.append({
                'id': t(pr, 'PromotionID'), 'desc': t(pr, 'PromotionDescription'),
                'end': e.date().isoformat(), 'code': t(pi, 'ItemCode'),
                'reward': t(pi, 'RewardType') or t(pr, 'RewardType'),
                'minqty': t(pi, 'MinQty') or t(pr, 'MinQty'),
                'dprice': t(pi, 'DiscountedPrice') or t(pr, 'DiscountedPrice'),
                'dper': t(pi, 'DiscountedPricePerMida') or t(pr, 'DiscountedPricePerMida'),
                'rate': t(pi, 'DiscountRate') or t(pr, 'DiscountRate'),
                'nitems': len(items),
            })
    return out

if __name__ == '__main__':
    kind, src, dst = sys.argv[1:4]
    data = prices(src) if kind == 'prices' else promos(src, datetime.now())
    json.dump(data, open(dst, 'w', encoding='utf8'), ensure_ascii=False)
    print(kind, len(data))
