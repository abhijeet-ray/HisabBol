"""Deterministic restocking advice over integer-paise inventory snapshots."""

def purchase_plan(stock, budget=None):
    """Fill stockouts first, then the largest gaps, without spending beyond budget."""
    shortages=sorted((p for p in stock if p['stock']<p['minimum']),
                     key=lambda p:(p['stock']>0,p['stock']-p['minimum'],p['name'],p['id']))
    remaining=budget
    lines=[]
    unmet=[]
    for product in shortages:
        gap=product['minimum']-product['stock']
        cost=product.get('cost')
        if type(cost) is not int or cost<=0:
            unmet.append({'name':product['name'],'quantity':gap,'reason':'missing_cost'})
            continue
        quantity=gap if remaining is None else min(gap,remaining//cost)
        if quantity:
            lines.append({'name':product['name'],'quantity':quantity,'cost':quantity*cost})
            if remaining is not None:
                remaining-=quantity*cost
        if quantity<gap:
            unmet.append({'name':product['name'],'quantity':gap-quantity,'reason':'budget'})
    return {'budget':budget,'remaining':remaining,'estimated_cost':sum(p['cost'] for p in lines),
            'items':lines,'unmet':unmet}


def collection_candidates(people, overdue, aged, ranked, target):
    """Suggest distinct follow-ups, capped by positive outstanding and known stock cost."""
    available={p['id']:p['balance'] for p in people if p['balance']>0}
    candidates=[]
    used=set()
    for rows,reason in ((overdue,'overdue'),(aged,'aged'),(ranked,'outstanding')):
        for row in rows:
            customer=row['customer_id'] if reason=='overdue' else row['id']
            if customer in used or customer not in available:
                continue
            amount=min(available[customer],row.get('amount',available[customer]),target)
            if amount<=0:
                continue
            candidates.append({'name':row['name'],'amount':amount,'reason':reason,
                               'outstanding':available[customer]})
            used.add(customer)
            target-=amount
            if target==0 or len(candidates)==3:
                return candidates
    return candidates
