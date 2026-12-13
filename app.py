import os, re, uuid, unicodedata, json, html
import asyncio
from hmac import compare_digest
from datetime import date
from fastapi.responses import Response
from sqlalchemy import delete
from datetime import datetime, timezone, timedelta
from decimal import Decimal, InvalidOperation
from pathlib import Path
from contextlib import asynccontextmanager
from contextvars import ContextVar
from starlette.responses import JSONResponse, RedirectResponse
from starlette.datastructures import Headers, MutableHeaders
from fastapi import Depends, FastAPI, HTTPException, Request
from difflib import SequenceMatcher
from fastapi.staticfiles import StaticFiles
from advisor import collection_candidates, purchase_plan
from pydantic import BaseModel, Field, StrictInt, StrictBool
from sqlalchemy import text as sql_text, create_engine, MetaData, Table, Column, String, Integer, ForeignKey, select, func, insert, update, case

ROOT=Path(__file__).resolve().parent
DB_PATH=Path(os.getenv('HISABBOL_DB_PATH') or ROOT / 'hisabbol-v8-demo.db').resolve()
DEMO_MODE=os.getenv('HISABBOL_DEMO_MODE','public')
if DEMO_MODE not in ('public','local'):
    raise RuntimeError('HISABBOL_DEMO_MODE must be public or local.')
ADMIN_TOKEN=os.getenv('HISABBOL_ADMIN_TOKEN','')
DB_PATH.parent.mkdir(parents=True, exist_ok=True)
def db_engine(path):
    return create_engine(f'sqlite:///{path}', connect_args={'check_same_thread':False,'timeout':15},pool_pre_ping=True)
main_engine=db_engine(DB_PATH)
demo_engine=db_engine(DB_PATH.with_name(DB_PATH.stem+'-sandbox.db'))
workspace=ContextVar('workspace',default=False)
class WorkspaceEngine:
    def __getattr__(self,key):
        return getattr(demo_engine if workspace.get() else main_engine,key)
engine=WorkspaceEngine()
m=MetaData()
customers=Table('hb_customers',m,Column('id',String(40),primary_key=True),Column('name',String(100),nullable=False),Column('aliases',String(500),nullable=False))
entries=Table('hb_entries',m,Column('id',String(40),primary_key=True),Column('customer_id',ForeignKey('hb_customers.id'),nullable=False),Column('kind',String(12),nullable=False),Column('amount',Integer,nullable=False),Column('created',String(40),nullable=False),Column('note',String(200),nullable=False))
drafts=Table('hb_drafts',m,Column('id',String(40),primary_key=True),Column('customer_id',ForeignKey('hb_customers.id'),nullable=False),Column('kind',String(12),nullable=False),Column('amount',Integer,nullable=False),Column('created',String(40),nullable=False),Column('status',String(12),nullable=False))
reversal_requests=Table('hb_reversal_requests',m,Column('draft_id',ForeignKey('hb_drafts.id'),primary_key=True),Column('original_id',ForeignKey('hb_entries.id'),nullable=False))
reversals=Table('hb_reversals',m,Column('original_id',ForeignKey('hb_entries.id'),primary_key=True),Column('draft_id',ForeignKey('hb_drafts.id'),unique=True,nullable=False))
profiles=Table('hb_profiles',m,Column('customer_id',ForeignKey('hb_customers.id'),primary_key=True),Column('credit_limit',Integer,nullable=True))
promises=Table('hb_promises',m,Column('id',String(40),primary_key=True),Column('customer_id',ForeignKey('hb_customers.id'),nullable=False),Column('amount',Integer,nullable=False),Column('due',String(10),nullable=False),Column('status',String(12),nullable=False))
receipts=Table('hb_receipts',m,Column('entry_id',ForeignKey('hb_entries.id'),primary_key=True),Column('before',Integer,nullable=False),Column('after',Integer,nullable=False))
draft_operations=Table('hb_draft_operations',m,
    Column('operation_id',String(80),primary_key=True),
    Column('fingerprint',String(200),nullable=False),
    Column('draft_id',ForeignKey('hb_drafts.id'),unique=True,nullable=False))
products=Table('hb_products',m,
    Column('id',String(32),primary_key=True),Column('name',String(80),nullable=False),
    Column('stock',Integer,nullable=False),Column('sell',Integer,nullable=False),
    Column('cost',Integer,nullable=False),Column('minimum',Integer,nullable=False))
sale_items=Table('hb_sale_items',m,
    Column('draft_id',ForeignKey('hb_drafts.id'),primary_key=True),
    Column('product_id',ForeignKey('hb_products.id'),nullable=False),
    Column('quantity',Integer,nullable=False),Column('unit_price',Integer,nullable=False),
    Column('entry_id',ForeignKey('hb_entries.id'),unique=True,nullable=True))
CATALOGUE=(
    ('biscuit','Biscuit packet',24,1500,1100,8),
    ('rice','Rice bag',4,6500,5300,6),
    ('tea','Tea pack',3,8500,6900,5),
    ('soap','Soap bar',15,3200,2400,6),
    ('oil','Oil bottle',0,14000,11900,4),
    ('noodle','Noodle packet',18,1800,1400,6),
)
def seed_catalogue(c):
    c.execute(insert(products),[dict(zip(('id','name','stock','sell','cost','minimum'),row)) for row in CATALOGUE])

# A reversal is an immutable opposite entry linked to its original.
IST=timezone(timedelta(hours=5,minutes=30))
def now(): return datetime.now(IST).isoformat(timespec='seconds')
def uid(): return uuid.uuid4().hex
def norm(s):
    s=unicodedata.normalize('NFKC',s).casefold()
    return ''.join(str(unicodedata.decimal(c)) if c.isdecimal() else c for c in s).strip()
def normalize_command(text):
    return ' '.join(norm(text).replace('’', "'").replace('‘', "'").split())

def money(n): return f'₹{n/100:,.2f}'.removesuffix('.00')
def initialize():
    m.create_all(demo_engine if workspace.get() else main_engine)
    with engine.begin() as c:
        c.execute(sql_text('BEGIN IMMEDIATE'))
        if not c.execute(select(func.count()).select_from(products)).scalar():seed_catalogue(c)
        if c.execute(select(func.count()).select_from(customers)).scalar(): return
        seed(c)
def seed(c):
        people=[('ramesh','Ramesh Sharma','ramesh|रमेश|रमेश शर्मा',125000),('sita','Sita Patil','sita|seeta|सीता|सीता पाटील',135000),('amitv','Amit Verma','amit|अमित|अमित वर्मा',210000),('amitp','Amit Patel','amit|अमित|अमित पटेल',95000),('meena','Meena Joshi','meena|मीना|मीना जोशी',45000),('sunil','Sunil Yadav','sunil|सुनील|सुनील यादव',275000)]
        for i,n,a,b in people:
            c.execute(insert(customers).values(id=i,name=n,aliases=a))
            c.execute(insert(entries).values(id=uid(),customer_id=i,kind='credit',amount=b,created=(datetime.now(IST)-timedelta(days=30)).isoformat(timespec='seconds'),note='Demo opening credit'))
        # Fictional historical sales and matched repayments, preserving opening balances.
        for offset in range(29,0,-1):
            i=people[offset%len(people)][0]; a=(120+((offset*137)%880))*100
            sale=(datetime.now(IST)-timedelta(days=offset)).replace(hour=9,minute=15,second=0)
            paid=sale.replace(hour=17,minute=30)
            for k,stamp in [('credit',sale),('repayment',paid)]:
                c.execute(insert(entries).values(id=uid(),customer_id=i,kind=k,amount=a,created=stamp.isoformat(timespec='seconds'),note='Demo historical transaction'))
        for i,k,a in [('sita','repayment',50000),('sunil','credit',30000),('meena','credit',15000)]: c.execute(insert(entries).values(id=uid(),customer_id=i,kind=k,amount=a,created=now(),note='Demo transaction'))
@asynccontextmanager
async def lifespan(app):
    initialize()
    token=workspace.set(True)
    try: initialize()
    finally: workspace.reset(token)
    yield
app=FastAPI(title='HisabBol',lifespan=lifespan,docs_url=None,redoc_url=None,openapi_url=None)
@app.middleware('http')
async def choose_workspace(request,call_next):
    path=request.scope['path']
    if path=='/sandbox':return RedirectResponse('/sandbox/')
    sandbox=path.startswith('/sandbox/')
    token=workspace.set(sandbox)
    try:
        if sandbox:
            request.scope['path']=path[len('/sandbox'):]
            request.scope['raw_path']=request.scope['path'].encode()
        return await call_next(request)
    finally: workspace.reset(token)

class DemoBoundary:
    """Bound requests before JSON parsing and protect browser responses."""
    def __init__(self, app):
        self.app=app
        self.in_flight=0

    async def __call__(self, scope, receive, send):
        if scope['type']!='http':
            return await self.app(scope,receive,send)
        path=scope['path']
        is_api=path.startswith(('/api/','/sandbox/api/'))

        async def protected_send(message):
            if message['type']=='http.response.start':
                headers=MutableHeaders(scope=message)
                headers['Content-Security-Policy']=(
                    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; "
                    "img-src 'self' data: blob:; object-src 'none'; base-uri 'none'; "
                    "frame-ancestors 'none'; form-action 'self'")
                headers['X-Frame-Options']='DENY'
                headers['X-Content-Type-Options']='nosniff'
                headers['Referrer-Policy']='no-referrer'
                headers['Permissions-Policy']='microphone=(self), camera=(), geolocation=()'
                if is_api:headers['Cache-Control']='no-store'
            await send(message)

        async def reject(status,detail):
            await JSONResponse({'detail':detail},status_code=status)(scope,receive,protected_send)

        if not is_api:
            return await self.app(scope,receive,protected_send)
        route=path.removeprefix('/sandbox').rstrip('/')
        if route in ('/api/backup','/api/restore','/api/evaluation','/api/reset-sandbox'):
            try:
                check_demo_admin(Headers(scope=scope))
            except HTTPException as error:
                return await JSONResponse({'detail':error.detail},status_code=error.status_code,
                                          headers=error.headers)(scope,receive,protected_send)
        if self.in_flight>=32 and path not in ('/api/health','/sandbox/api/health'):
            return await reject(429,'The demo is busy. Try again shortly.')
        self.in_flight+=1
        try:
            if scope['method'] in ('POST','PUT','PATCH'):
                limit=10_000_000 if path.rstrip('/').endswith('/restore') else 16_384
                length=Headers(scope=scope).get('content-length')
                if length is not None:
                    if len(length)>20 or not re.fullmatch(r'[0-9]+',length):
                        return await reject(400,'Invalid request length.')
                    if int(length)>limit:
                        return await reject(413,'Request is too large.')
                body=bytearray()
                try:
                    async with asyncio.timeout(10):
                        while True:
                            message=await receive()
                            if message['type']=='http.disconnect':return
                            chunk=message.get('body',b'')
                            if len(body)+len(chunk)>limit:
                                return await reject(413,'Request is too large.')
                            body.extend(chunk)
                            if not message.get('more_body',False):break
                except TimeoutError:
                    return await reject(408,'Request upload timed out.')

                async def replay():
                    nonlocal body
                    if body is None:return await receive()
                    data=bytes(body)
                    body=None
                    return {'type':'http.request','body':data,'more_body':False}

                return await self.app(scope,replay,protected_send)
            return await self.app(scope,receive,protected_send)
        finally:
            self.in_flight-=1

app.add_middleware(DemoBoundary)

def check_demo_admin(headers):
    if DEMO_MODE!='local' or len(ADMIN_TOKEN)<32:
        raise HTTPException(403,'Administrative operations are disabled for this demo.')
    expected=('Bearer '+ADMIN_TOKEN).encode()
    provided=headers.get('Authorization','').encode()
    if not compare_digest(provided,expected):
        raise HTTPException(401,'A local maintenance token is required.',headers={'WWW-Authenticate':'Bearer'})

def require_demo_admin(request:Request):
    check_demo_admin(request.headers)

def balance(c,i):
    return c.execute(select(func.coalesce(func.sum(case((entries.c.kind=='credit',entries.c.amount),else_=-entries.c.amount)),0)).where(entries.c.customer_id==i)).scalar()
def entry_totals(rows):
    return dict(credit=sum(t['amount'] if t['kind']=='credit' else -t['amount'] for t in rows if (t['kind']=='credit') != bool(t['reversal_of'])),collected=sum(t['amount'] if t['kind']=='repayment' else -t['amount'] for t in rows if (t['kind']=='repayment') != bool(t['reversal_of'])),count=len(rows))

def snapshot(c, *, full_history=False, as_of=None):
    as_of=as_of or datetime.now(IST).date()
    people=[dict(r) for r in c.execute(select(customers)).mappings()]
    for p in people:
        p['balance']=balance(c,p['id'])
        p['credit_limit']=c.execute(select(profiles.c.credit_limit).where(profiles.c.customer_id==p['id'])).scalar()
    commitments=[dict(r) for r in c.execute(select(promises,customers.c.name).join(customers).order_by(promises.c.due)).mappings()]
    for q in commitments:q['overdue']=q['status']=='open' and q['due']<as_of.isoformat()
    history=[dict(r) for r in c.execute(select(entries,customers.c.name).join(customers).order_by(entries.c.created.desc(),entries.c.id.desc())).mappings()]
    links={r.draft_id:r.original_id for r in c.execute(select(reversals).join(entries,reversals.c.draft_id==entries.c.id))}
    originals=set(links.values())
    for t in history:
        t['reversal_of']=links.get(t['id']);t['reversed']=t['id'] in originals
        t['can_reverse']=not t['reversal_of'] and not t['reversed'] and t['note']=='Confirmed transaction'
    today=[t for t in history if t['created'].startswith(as_of.isoformat())]
    # Reversals are not cash collections or new credit; they adjust their original category.
    days=[]
    for offset in range(29,-1,-1):
        date=(as_of-timedelta(days=offset)).isoformat()
        days.append(dict(date=date,**entry_totals([t for t in history if t['created'].startswith(date)])))
    ranked=sorted([p for p in people if p['balance']>0],key=lambda p:(-p['balance'],p['id']))
    return dict(customers=people,history=history[:200] if DEMO_MODE=='public' and not full_history else history,outstanding=sum(p['balance'] for p in ranked),**entry_totals(today),days=days[-7:],month=days,top=ranked[:3],pending_count=len(ranked),promises=commitments)
@app.get('/api/dashboard')
def dashboard():
    with engine.connect() as c:
        c.execute(sql_text('BEGIN'))
        return dict(snapshot(c),inventory=inventory(c))
@app.get('/api/config')
def config():return {'voice':'browser','parser':'local','db':'SQLite','external_keys_required':False,'enhanced_voice':False,'enhanced_intent':False,'version':'8','sandbox':workspace.get(),'demo_mode':DEMO_MODE,'fictional_data_only':True}
@app.get('/api/health')
def health():
    with engine.connect() as c:c.execute(select(func.count()).select_from(customers)).scalar()
    return {'status':'ok'}
class NewCustomer(BaseModel):name:str=Field(min_length=2,max_length=100); aliases:str=Field(default='',max_length=400)
@app.post('/api/customers')
def add_customer(b:NewCustomer):
    name=b.name.strip()
    if len(name)<2:raise HTTPException(400,'Enter a valid name.')
    with engine.begin() as c:
        if any(norm(r.name)==norm(name) for r in c.execute(select(customers.c.name))):raise HTTPException(409,'Customer already exists.')
        i=uid();c.execute(insert(customers).values(id=i,name=name,aliases=b.aliases));return {'id':i,'name':name}
class DraftIn(BaseModel):customer_id:str;kind:str;amount:StrictInt=Field(gt=0,le=100000000);operation_id:str=Field(min_length=16,max_length=80)
class SaleDraftIn(BaseModel):
    text:str=Field(min_length=1,max_length=500)
    operation_id:str=Field(min_length=16,max_length=80)

class Command(BaseModel):text:str=Field(min_length=1,max_length=500);language:str='hi-IN';context_id:str|None=None;use_ai:bool=True;purpose:str='command'
class Confirm(BaseModel):
    confirm:StrictBool
    accept_limit:StrictBool=False
    reviewed_kind:str=Field(min_length=1,max_length=12)
    review_revision:str=Field(min_length=1,max_length=120)

class SandboxReset(BaseModel):
    confirm:StrictBool

class CorrectDraft(BaseModel):
    amount:StrictInt=Field(gt=0,le=100000000)
    operation_id:str=Field(min_length=16,max_length=80)

def draft_view(c,d):
    name=c.execute(select(customers.c.name).where(customers.c.id==d['customer_id'])).scalar_one()
    b=balance(c,d['customer_id'])
    original=c.execute(select(reversal_requests.c.original_id).where(reversal_requests.c.draft_id==d['id'])).scalar()
    recent=(datetime.now(IST)-timedelta(minutes=2)).isoformat(timespec='seconds')
    similar=not original and bool(c.execute(select(entries.c.id).where(entries.c.customer_id==d['customer_id'],entries.c.kind==d['kind'],entries.c.amount==d['amount'],entries.c.created>=recent,entries.c.note=='Confirmed transaction').limit(1)).scalar())
    projected=b+(d['amount'] if d['kind']=='credit' else -d['amount'])
    limit=c.execute(select(profiles.c.credit_limit).where(profiles.c.customer_id==d['customer_id'])).scalar()
    entry_count=c.execute(select(func.count()).select_from(entries).where(entries.c.customer_id==d['customer_id'])).scalar()
    revision=f'{entry_count}:{b}:{limit if limit is not None else "none"}'
    result=dict(d,name=name,balance=b,projected=projected,reversal_of=original,similar_recent=similar,credit_limit=limit,limit_exceeded=not original and d['kind']=='credit' and limit is not None and projected>limit,review_revision=revision)
    linked=sale_items.c.entry_id==original if original else sale_items.c.draft_id==d['id']
    sale=c.execute(select(sale_items,products.c.name,products.c.stock).join(products).where(linked)).mappings().first()
    if sale:
        projected_stock=sale['stock']+sale['quantity']*(1 if original else -1)
        result.update(sale=dict(sale,projected_stock=projected_stock),
                      review_revision=f"{revision}:{sale['product_id']}:{sale['stock']}")
    return result
def operation_fingerprint(customer_id,kind,amount):
    return f'create:{customer_id}:{kind}:{amount}'
def draft_for_operation(c,operation_id,fingerprint):
    existing=c.execute(select(draft_operations).where(draft_operations.c.operation_id==operation_id)).mappings().first()
    if not existing:return None
    if existing['fingerprint']!=fingerprint:
        raise HTTPException(409,'This operation identifier was already used with different transaction details.')
    draft=c.execute(select(drafts).where(drafts.c.id==existing['draft_id'])).mappings().one()
    return draft_view(c,dict(draft))
@app.post('/api/drafts')
def make_draft(b:DraftIn):
    if b.kind not in ('credit','repayment'):raise HTTPException(400,'Invalid transaction type.')
    with engine.begin() as c:
        c.execute(sql_text('BEGIN IMMEDIATE'))
        fingerprint=operation_fingerprint(b.customer_id,b.kind,b.amount)
        existing=draft_for_operation(c,b.operation_id,fingerprint)
        if existing:return existing
        if not c.execute(select(customers.c.id).where(customers.c.id==b.customer_id)).scalar():raise HTTPException(404,'Customer not found.')
        if b.kind=='repayment' and b.amount>balance(c,b.customer_id):raise HTTPException(400,'Repayment exceeds the outstanding balance. Check the amount.')
        d=dict(id=uid(),customer_id=b.customer_id,kind=b.kind,amount=b.amount,created=now(),status='pending');c.execute(insert(drafts).values(**d))
        c.execute(insert(draft_operations).values(operation_id=b.operation_id,fingerprint=fingerprint,draft_id=d['id']))
        return draft_view(c,d)
SALE_COMMAND=re.compile(r"(?P<customer>[^,;.!?]+?)\s+(?:ko|को|ला)\s+(?P<quantity>\S+)\s+(?P<product>[^,;.!?]+?)\s+(?:udhaar|udhar|उधार|उधारी)(?:\s+(?:diye|diya|दिए|दिये|दिया|दिले))?")
PRODUCT_ALIASES={
    'biscuit':('biscuit','biscuits','biscuit packet','biscuit packets','बिस्किट','बिस्किट पैकेट','बिस्किट पाकीट'),
    'rice':('rice bag','rice bags','चावल का बैग','तांदळाची पिशवी'),
    'tea':('tea pack','tea packs','चाय का पैकेट','चहाचे पाकीट'),
    'soap':('soap bar','soap bars','साबुन','साबण'),
    'oil':('oil bottle','oil bottles','तेल की बोतल','तेलाची बाटली'),
    'noodle':('noodle packet','noodle packets','noodles packet','नूडल्स का पैकेट'),
}

def inventory(c):
    catalogue=[dict(p) for p in c.execute(select(products).order_by(products.c.name)).mappings()]
    return [dict(p,reorder=max(0,p['minimum']-p['stock']),
                 reorder_cost=max(0,p['minimum']-p['stock'])*p['cost'] if p.get('cost') and p['cost']>0 else None) for p in catalogue]

def sale_terms(text, people):
    match=SALE_COMMAND.fullmatch(text.rstrip(' .!?।'))
    if not match:
        looks_itemized=has(text,['udhaar','udhar','उधार','उधारी']) and any(
            has(text,aliases) for aliases in PRODUCT_ALIASES.values())
        return {} if looks_itemized else None
    product=next((key for key,aliases in PRODUCT_ALIASES.items() if match['product'] in aliases),None)
    if not product:
        return {} if has(match['product'],['packet','pack','bag','bottle','bar','पैकेट','पाकीट','बाटली']) else None
    quantity=match['quantity']
    units=int(quantity) if re.fullmatch(r'[0-9]{1,6}',quantity) else NUMBER_WORDS.get(quantity)
    matches=[p['id'] for p in people if match['customer'] in {
        norm(p['name']),norm(p['name'].split()[0]),*(norm(alias) for alias in p['aliases'].split('|') if alias)}]
    if not units or units>10000 or len(matches)!=1:
        return {}
    return {'product_id':product,'quantity':units,'customer_id':matches[0]}

@app.post('/api/sales/draft')
def make_sale_draft(b:SaleDraftIn):
    text=normalize_command(b.text)
    if unsafe_command(text,DATE_RE.sub(' ',text)) or DATE_RE.search(text):
        raise HTTPException(400,'Give one clear itemized credit sale.')
    with engine.begin() as c:
        c.execute(sql_text('BEGIN IMMEDIATE'))
        terms=sale_terms(text,c.execute(select(customers)).mappings())
        if not terms:
            raise HTTPException(400,'Use one exact customer, a whole quantity and a catalogue product.')
        product=c.execute(select(products).where(products.c.id==terms['product_id'])).mappings().one()
        amount=terms['quantity']*product['sell']
        fingerprint=f"sale:{terms['customer_id']}:{terms['product_id']}:{terms['quantity']}:{product['sell']}"
        existing=draft_for_operation(c,b.operation_id,fingerprint)
        if existing:return existing
        if terms['quantity']>product['stock']:
            raise HTTPException(409,'Insufficient stock for this quantity.')
        if not 0<amount<=100000000:
            raise HTTPException(400,'Sale amount is outside the allowed range.')
        d=dict(id=uid(),customer_id=terms['customer_id'],kind='credit',amount=amount,created=now(),status='pending')
        c.execute(insert(drafts).values(**d))
        c.execute(insert(draft_operations).values(operation_id=b.operation_id,fingerprint=fingerprint,draft_id=d['id']))
        c.execute(insert(sale_items).values(draft_id=d['id'],product_id=product['id'],
                                           quantity=terms['quantity'],unit_price=product['sell']))
        return draft_view(c,d)

@app.post('/api/drafts/{i}/confirm')
def confirm(i:str,b:Confirm):
    if not b.confirm:raise HTTPException(400,'Explicit confirmation required.')
    with engine.begin() as c:
        c.execute(sql_text('BEGIN IMMEDIATE'))
        # Atomic conditional update claims the draft; repeated requests cannot insert twice.
        d=c.execute(select(drafts).where(drafts.c.id==i)).mappings().first()
        if not d:raise HTTPException(404,'Draft not found.')
        if b.reviewed_kind is not None and b.reviewed_kind != d['kind']:
            raise HTTPException(409,'Transaction type conflict. Review the draft again.')
        if d['status']=='cancelled':raise HTTPException(409,'Draft cancelled.')
        if d['status']=='saved':
            saved=c.execute(select(receipts).where(receipts.c.entry_id==i)).mappings().one()
            return {'status':'saved','id':i,'balance':saved['after'],'receipt':dict(saved)}
        if d['status']=='pending':
            if datetime.fromisoformat(d['created'])<datetime.now(IST)-timedelta(minutes=15):raise HTTPException(409,'Draft expired. Create a new one.')
            original=c.execute(select(reversal_requests.c.original_id).where(reversal_requests.c.draft_id==i)).scalar()
            current_review=draft_view(c,d)
            sale=current_review.get('sale')
            if sale and sale['projected_stock']<0:
                raise HTTPException(409,'Insufficient stock. Cancel and create a new sale draft.')
            if b.review_revision!=current_review['review_revision']:
                raise HTTPException(409,detail={'code':'review_changed','message':'The reviewed terms changed. Check the current balance and stock, then approve again.','draft':current_review})
            if d['kind']=='repayment' and d['amount']>current_review['balance']:raise HTTPException(409,detail={'code':'financial_blocked','message':'Balance changed or reversal would create a negative balance. Review the ledger.','draft':current_review})
            if original and c.execute(select(reversals.c.original_id).where(reversals.c.original_id==original)).scalar():raise HTTPException(409,'Original entry already reversed.')
            view=current_review
            if view['limit_exceeded'] and not b.accept_limit:raise HTTPException(409,'Credit limit exceeded. Explicit additional approval is required.')
            claimed=c.execute(update(drafts).where(drafts.c.id==i,drafts.c.status=='pending').values(status='saved')).rowcount
            if claimed:
                c.execute(insert(entries).values(id=i,customer_id=d['customer_id'],kind=d['kind'],amount=d['amount'],created=now(),note='Reversal' if original else 'Confirmed transaction'))
                c.execute(insert(receipts).values(entry_id=i,before=view['balance'],after=view['projected']))
                if original:c.execute(insert(reversals).values(original_id=original,draft_id=i))
                if sale:
                    c.execute(update(products).where(products.c.id==sale['product_id']).values(stock=sale['projected_stock']))
                    if not original:c.execute(update(sale_items).where(sale_items.c.draft_id==i).values(entry_id=i))
        existing=c.execute(select(entries.c.id).where(entries.c.id==i)).scalar()
        if not existing:raise HTTPException(409,'Draft is no longer available.')
        saved=c.execute(select(receipts).where(receipts.c.entry_id==i)).mappings().one()
        return {'status':'saved','id':i,'balance':saved['after'],'receipt':dict(saved)}

@app.post('/api/drafts/{i}/correct')
def correct_draft(i:str,b:CorrectDraft):
    with engine.begin() as c:
        c.execute(sql_text('BEGIN IMMEDIATE'))
        old=c.execute(select(drafts).where(drafts.c.id==i)).mappings().first()
        if not old:raise HTTPException(404,'Draft not found.')
        fingerprint=f'correct:{i}:{old["customer_id"]}:{old["kind"]}:{b.amount}'
        existing=draft_for_operation(c,b.operation_id,fingerprint)
        if existing:return existing
        if c.execute(select(sale_items.c.draft_id).where(sale_items.c.draft_id==i)).scalar() or c.execute(select(reversal_requests.c.draft_id).where(reversal_requests.c.draft_id==i)).scalar():
            raise HTTPException(409,'Cancel and create a new draft to change these terms.')
        if old['status']!='pending':raise HTTPException(409,'Only a pending draft can be corrected.')
        if datetime.fromisoformat(old['created'])<datetime.now(IST)-timedelta(minutes=15):raise HTTPException(409,'Draft expired. Create a new one.')
        if old['kind']=='repayment' and b.amount>balance(c,old['customer_id']):
            raise HTTPException(400,'Repayment exceeds the outstanding balance. The original draft is unchanged.')
        replacement=dict(id=uid(),customer_id=old['customer_id'],kind=old['kind'],amount=b.amount,created=now(),status='pending')
        c.execute(insert(drafts).values(**replacement))
        c.execute(insert(draft_operations).values(operation_id=b.operation_id,fingerprint=fingerprint,draft_id=replacement['id']))
        c.execute(update(drafts).where(drafts.c.id==i,drafts.c.status=='pending').values(status='cancelled'))
        return draft_view(c,replacement)
@app.post('/api/reverse/{entry_id}')
def reverse_entry(entry_id:str):
    with engine.begin() as c:
        e=c.execute(select(entries).where(entries.c.id==entry_id)).mappings().first()
        if not e or e['note']!='Confirmed transaction':raise HTTPException(400,'Choose a confirmed, non-demo transaction.')
        if c.execute(select(reversals.c.original_id).where(reversals.c.original_id==entry_id)).scalar():raise HTTPException(409,'Already reversed.')
        kind='repayment' if e['kind']=='credit' else 'credit'
        if kind=='repayment' and e['amount']>balance(c,e['customer_id']):raise HTTPException(409,'Cannot reverse credit after related repayments. Review the account.')
        d=dict(id=uid(),customer_id=e['customer_id'],kind=kind,amount=e['amount'],created=now(),status='pending')
        c.execute(insert(drafts).values(**d));c.execute(insert(reversal_requests).values(draft_id=d['id'],original_id=entry_id))
        return draft_view(c,d)

@app.post('/api/drafts/{i}/cancel')
def cancel(i:str):
    with engine.begin() as c:
        c.execute(update(drafts).where(drafts.c.id==i,drafts.c.status=='pending').values(status='cancelled'))
        status=c.execute(select(drafts.c.status).where(drafts.c.id==i)).scalar()
        if status is None:raise HTTPException(404,'Draft not found.')
        if status!='cancelled':raise HTTPException(409,'Transaction already saved.')
    return {'status':'cancelled'}

def has(s,words):return any(contains(s,w) for w in words)
def contains(s,w):return bool(w and re.search(r'(?<!\w)'+re.escape(w)+r'(?!\w)',s))

# Explicit vocabulary, not a general-language model. Longest phrases win;
# multiple amounts or conflicting intents always require a clarification.
NUMBER_WORDS={}
for value,aliases in {
    1:'one|ek|एक',2:'two|do|don|दो|दोन',3:'three|teen|tin|तीन',4:'four|char|chaar|चार',
    5:'five|paanch|panch|pach|पांच|पाँच|पाच',6:'six|chhe|saha|छह|सहा',7:'seven|saat|सात',
    8:'eight|aath|आठ',9:'nine|nau|nav|नौ|नऊ',10:'ten|das|daha|दस|दहा',
    11:'eleven|gyarah|अकरा|ग्यारह',12:'twelve|barah|बारा|बारह',15:'fifteen|pandrah|पंद्रह|पंधरा',
    20:'twenty|bees|vis|बीस|वीस',25:'twenty five|pachis|pachees|पच्चीस|पंचवीस',
    30:'thirty|tees|तीस',35:'thirty five|paintis|पैंतीस|पस्तीस',40:'forty|chalis|चालीस|चाळीस',
    45:'forty five|पैंतालीस|पंचेचाळीस',50:'fifty|pachas|पचास|पन्नास',60:'sixty|saath|साठ',
    70:'seventy|sattar|सत्तर',75:'seventy five|pachattar|पचहत्तर|पंच्याहत्तर',80:'eighty|assi|अस्सी|ऐंशी',
    90:'ninety|nabbe|नब्बे|नव्वद'}.items():
    for alias in aliases.split('|'): NUMBER_WORDS[alias]=value
for ten,t in [('twenty',20),('thirty',30),('forty',40),('fifty',50),('sixty',60),('seventy',70),('eighty',80),('ninety',90)]:
    for one,v in [('one',1),('two',2),('three',3),('four',4),('five',5),('six',6),('seven',7),('eight',8),('nine',9)]:
        NUMBER_WORDS[ten+' '+one]=t+v
        NUMBER_WORDS[ten+'-'+one]=t+v
NUMBER_WORDS.update({'पच्चास':50,'अठरा':18,'अठारह':18,'चौदह':14,'चौदा':14,'तेरह':13,'तेरा':13,'सोलह':16,'सोळा':16,'सत्रह':17,'सतरा':17,'उन्नीस':19,'एकोणीस':19,'पच्चीस':25,'पंचवीस':25,'छब्बीस':26,'सव्वीस':26,'सत्ताईस':27,'सत्तावीस':27,'अट्ठाईस':28,'अठ्ठावीस':28,'उनतीस':29,'एकोणतीस':29,'पैंतीस':35,'पस्तीस':35,'पैंतालीस':45,'पंचेचाळीस':45,'पचपन':55,'पंचावन्न':55,'पैंसठ':65,'पासष्ट':65,'पचहत्तर':75,'पंच्याहत्तर':75,'पचासी':85,'पंच्याऐंशी':85,'पचानवे':95,'पंच्याण्णव':95,'thirteen':13,'fourteen':14,'sixteen':16,'seventeen':17,'eighteen':18,'nineteen':19,'सैंतीस':37,'सैंतालीस':47,'सत्तावन':57,'सड़सठ':67,'सत्तानवे':97,'छत्तीस':36,'छियालीस':46,'छप्पन':56,'छियासठ':66,'छिहत्तर':76,'छियासी':86,'छियानवे':96,'उनतालीस':39,'उनचास':49,'उनसठ':59,'उनहत्तर':69,'उनासी':79,'निन्यानवे':99,'एकतीस':31,'इकतीस':31,'इकतालीस':41,'इक्यावन':51,'इकसठ':61,'इकहत्तर':71,'इक्यासी':81,'इक्यानवे':91,'बत्तीस':32,'बयालीस':42,'बावन':52,'बासठ':62,'बहत्तर':72,'बयासी':82,'बानवे':92,'तैंतीस':33,'तैंतालीस':43,'तिरपन':53,'तिरसठ':63,'तिहत्तर':73,'तिरासी':83,'तिरानवे':93,'चौंतीस':34,'चवालीस':44,'चौवन':54,'चौंसठ':64,'चौहत्तर':74,'चौरासी':84,'चौरानवे':94,'अड़तीस':38,'अड़तालीस':48,'अट्ठावन':58,'अड़सठ':68,'अठहत्तर':78,'अट्ठासी':88,'अट्ठानवे':98,'सत्तासी':87,'सतहत्तर':77,'नवासी':89})
AMOUNT_PHRASES={}
for value,aliases in {100:'hundred|sau|सौ|शंभर',150:'dedh sau|डेढ़ सौ|डेढ सौ|दीडशे|दीड शे',
    200:'दो सौ|दोनशे|don she|donshe',250:'dhai sau|ढाई सौ|अडीचशे',300:'तीनशे',350:'saadhe teen sau|sadhe teen sau|साढ़े तीन सौ|साढे तीन सौ|साडेतीनशे|साडे तीनशे',
    400:'चारशे',500:'पाचशे',600:'सहाशे',700:'सातशे',800:'आठशे',900:'नऊशे',
    1000:'thousand|hazaar|hazar|हजार|हज़ार',1500:'dedh hazaar|dedh hazar|डेढ़ हजार|डेढ हजार|दीड हजार',
    2500:'dhai hazaar|dhai hazar|ढाई हजार|अडीच हजार',125:'sawa sau|sava sau|सवा सौ|सव्वाशे',175:'paune do sau|पौने दो सौ|पावणेदोनशे',450:'saadhe char sau|sadhe chaar sau|साढ़े चार सौ|साडेचारशे',550:'saadhe panch sau|साढ़े पांच सौ|साढ़े पाँच सौ|साडेपाचशे',750:'saadhe saat sau|साढ़े सात सौ|साडेसातशे'}.items():
    for alias in aliases.split('|'): AMOUNT_PHRASES[alias]=value
for word,n in NUMBER_WORDS.items():
    if n<=9:
        for unit,multiplier in [('hundred',100),('sau',100),('so',100),('सौ',100),('शे',100),('thousand',1000),('hazaar',1000),('hazar',1000),('हजार',1000),('हज़ार',1000)]:
            AMOUNT_PHRASES[word+' '+unit]=n*multiplier
# Single spoken amounts are only accepted with a currency marker, or as an
# exact follow-up amount. This avoids treating Hindi imperative "do" as 2.
CURRENCY=r'(?:rupees?|rupaye|rupay|rupee|rs\.?|रूपये|रूपए|रुपयें|रुपये|रुपए|रुपया|रुपयांची|रुपयांचे|रुपयांचा|रुपयाची|रुपयांचा|रुपयांची|रुपयेच)'
PHRASE_RE=re.compile(r'(?<!\w)(?:'+ '|'.join(re.escape(x) for x in sorted(AMOUNT_PHRASES,key=len,reverse=True))+r')(?!\w)')
WORD_RE=re.compile(r'(?<!\w)(?:'+ '|'.join(re.escape(x) for x in sorted(NUMBER_WORDS,key=len,reverse=True))+r')(?!\w)')
NUM_RE=re.compile(r'(?<![\w.])[-+−]?\d[\d,]*(?:\.\d+)?(?![\w.])')

UNIT = (r'(?:kilograms?|kilos?|kgs?|grams?|g|litres?|liters?|ml|dozens?|packets?|packs?|pieces?|pcs?|'
        r'किलोग्राम|किलो|ग्राम|ग्रॅम|लीटर|लिटर|मिलीलीटर|दर्जन|डझन|पैकेट|पॅकेट|नग)')
UNIT_RE = re.compile(r'(?<![^\W\d_])' + UNIT + r'(?!\w)')
QUANTITY_RE = re.compile(r'(?<![\w.,₹+−-])\d+(?:\.\d+)?\s*' + UNIT + r'(?!\w)')
PRICED_RE = re.compile(r'(?:₹\s*|(?<!\w)rs\.?\s*)\d|\d[\d,.]*\s*' + CURRENCY + r'(?!\w)')
MONTH = (r'(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|'
         r'aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?|'
         r'जनवरी|जानेवारी|फरवरी|फेब्रुवारी|मार्च|अप्रैल|एप्रिल|मई|मे|जून|जुलाई|जुलै|'
         r'अगस्त|ऑगस्ट|सितंबर|सप्टेंबर|अक्टूबर|ऑक्टोबर|नवंबर|नोव्हेंबर|दिसंबर|डिसेंबर)')
DATE_RE = re.compile(
    r'(?<!\w)(?:yesterday|tomorrow|(?:last|previous|next)\s+(?:week|month|year)|'
    r'बीते कल|कल|काल|उद्या|kal|अगले हफ्ते|अगले महीने|'
    r'\d{1,4}[-/]\d{1,2}(?:[-/]\d{1,4})?|\d{1,2}\.\d{1,2}\.\d{2,4}|'
    r'\d{1,2}(?:st|nd|rd|th)?\s+' + MONTH + r'(?:,?\s+\d{4})?|'
    + MONTH + r'\s+(?:\d{4}|\d{1,2}(?:st|nd|rd|th)?(?:,?\s+\d{4})?)|'
    r'(?:mon|tues|wednes|thurs|fri|satur|sun)day)(?!\w)')

# Bare amounts use the ledger's INR unit. Explicit foreign units must never be
# discarded, including adjacent ISO codes such as USD50 and 50USD.
FOREIGN_CURRENCY = re.compile(
    r'[$€£¥₩₽₺₿₫₱₪฿₦]|(?<![^\W\d_])(?:usd|eur|gbp|aed|sar|cad|aud|nzd|sgd|hkd|'
    r'jpy|cny|rmb|chf|rub|pkr|npr|lkr|bdt|myr|zar|idr|krw|thb|php|'
    r'dollars?|euros?|pounds?|dirhams?|riyals?|yen|yuan|taka|ringgit|bitcoin|'
    r'डॉलर|डालर|यूरो|युरो|पाउंड|पौंड|दिरहम|येन|युआन|टका|टाका)(?![^\W\d_])'
)
FOREIGN_RUPEE = re.compile(r'\b(?:pakistani|nepali|nepalese|sri lankan|indonesian|mauritian|seychellois)\s+rupees?\b')
PROHIBITION = re.compile(
    r"(?<!\w)(?:cannot|can['’]t|didn['’]t|won['’]t|did not|won't|should not|"
    r'न(?:का|को|ये)|नहीं|नही|नाह(?:ी|ीत)|नसावे|नसावी|नसल्यास|मत|न\s+करें|'
    r'naka|nako|nahi|nahin|naahi|nahit|mat)(?!\w)'
)
OUTGOING_PAYMENT = re.compile(
    r"(?:\b(?:i|we|the shop|our shop|shopkeeper)\s+(?:(?:have|had|already|just|also|actually)\s+)*"
    r"(?:paid|repaid|gave|returned|sent|transferred|refunded|settled|deposited)\b|"
    r"(?<!\w)(?:मैंने|हमने|मैने|दुकान\s+ने|मी|आम्ही|दुकानाने|maine|mainne|humne|hamne|aamhi|amhi|mi)"
    r"(?!\w).{0,110}(?<!\w)(?:दिए|दिये|दिया|दिली|दिलेला|दिले|दिला|दिए हैं|"
    r"भरे|भरले|चुकाए|चुकाया|भेजे|भेजा|पाठवले|पाठवली|diye|diya|dile|dili|dila|"
    r"paid|repay|payment kiya|paise diye|paise bheje|transfer kiya)(?!\w))"
)
PERSONAL_BALANCE = re.compile(
    r"(?:uska (?:remaining )?balance batao|उसका (?:बकाया|बाकी) बताओ|"
    r"उसका कितना (?:बकाया|बाकी) है|त्याचा बाकी किती|तिची बाकी किती|"
    r"(?:त्याच्याकडे|तिच्याकडे) किती बाकी आहे|"
    r"how much does (?:he|she|this customer) (?:still )?owe|"
    r"(?:show |tell me |what is )?(?:his|her|their|this customer's) "
    r"(?:remaining |outstanding )?balance)"
)
CONTEXT_CREDIT = tuple(map(re.compile, (
    r'(?:give|extend) (?:him|her|them) (.+?) (?:on credit|in credit)',
    r'add (?:another )?(.+?) to (?:his|her|their) (?:tab|credit account)',
    r'(?:use|usko) (.+?) (?:udhaar|udhar) (?:de do|likh do)',
    r'(?:उसे|उसको) (.+?) उधार (?:दो|दे दो|लिख दो)',
    r'(?:त्याला|तिला) (.+?) (?:उधारी|उधार) (?:द्या|नोंदवा)',
)))
COMPACT_THOUSANDS = re.compile(r'(?<![\w.,])([+−-]?)(\d+(?:\.\d+)?)k(?!\w)')


def expand_compact_thousands(text):
    # Keep the sign and reject decimal, overlong, or zero shorthand so
    # another number in the same turn cannot silently become the amount.
    matches = list(COMPACT_THOUSANDS.finditer(text))
    if any(not re.fullmatch(r'[1-9]\d{0,3}', m[2]) for m in matches):
        return None
    return COMPACT_THOUSANDS.sub(lambda m: m[1] + m[2] + '000', text)


def unsupported_currency(text):
    # 'टाका' is also the ordinary Marathi imperative for putting an entry on
    # an account. Keep that imperative in an explicit account construction.
    if has(text, ['खात्यावर','उधारीत','उधारीवर']):
        text = re.sub(r'\s+टाका[.!?।]*$', '', text)
    return bool(FOREIGN_CURRENCY.search(text) or FOREIGN_RUPEE.search(text))


def parse_amount(text, exact=False):
    s=norm(text).rstrip(' !?।').removesuffix('.')
    if unsupported_currency(s):
        return None
    s=re.sub(r'(?<![^\W\d_])inr(?![^\W\d_])', '₹', s).strip()
    if UNIT_RE.search(s):
        # Strip only complete numeric quantities. The remaining price must
        # carry currency and still pass the ordinary single-amount checks.
        if exact or not PRICED_RE.search(s) or has(s,['or','ya','या','किंवा']):
            return None
        s = QUANTITY_RE.sub(' ',s)
        if UNIT_RE.search(s) or not PRICED_RE.search(s):
            return None
    s=re.sub(r'(?<![\w.])([1-9])\s+(hundred|thousand|sau|hazaar|hazar|सौ|हजार|हज़ार)(?!\w)',lambda m:str(int(m[1])*(100 if m[2] in ('hundred','sau','सौ') else 1000)),s)
    # Reject a separated negative sign rather than reading a positive amount.
    if re.search(r'[-−]\s+\d',s):return None
    # Unsupported multipliers/decimal words cannot be silently ignored.
    if has(s,['lakh','lac','crore','million','billion','trillion','लाखों','करोड़ों','लाख','करोड़','करोड','लक्ष','कोटी','point','decimal','paise','पैसे का दशांश','पॉइंट']):return None
    if re.search(r'(?<!\w)(?:minus|negative|माइनस|ऋण|उणे|or|ya|किंवा|अथवा)(?!\w)',s):return None
    # Accept ordinary English compound tens and hundreds (e.g. two hundred fifty).
    # Match full adjacent number components, never silently discard a second amount.
    s=expand_compact_thousands(s)
    if s is None:
        return None
    phrases=[]
    def take(match):
        phrases.append((match.start(),match.end(),AMOUNT_PHRASES[match.group()]));return ' '*len(match.group())
    rest=PHRASE_RE.sub(take,s)
    nums=list(NUM_RE.finditer(rest)); words=[]
    for match in WORD_RE.finditer(rest):
        word=match.group(); tail=rest[match.end():]
        if (exact and rest.strip()==word) or re.match(r'\s+'+CURRENCY+r'(?!\w)',tail) or any(0<=match.start()-end<=5 and re.fullmatch(r'\s*(?:and\s*)?',s[end:match.start()]) for _,end,_ in phrases):
            words.append((match.start(),match.end(),NUMBER_WORDS[word]))
    if nums and (phrases or words) or len(nums)>1:return None
    # An unconsumed numeric word adjacent to a recognized phrase is not safe
    # to discard (e.g. 'twenty one hundred' or 'one hundred five hundred').
    if phrases:
        for m in WORD_RE.finditer(rest):
            if any(m.start()==a for a,_,_ in words):continue
            if any(m.end()<=a and re.fullmatch(r'\s*(?:and\s*)?',s[m.end():a]) for a,_,_ in phrases):return None

    if nums:
        raw=nums[0].group()
        if not re.fullmatch(r'(?:\d+|\d{1,3}(?:,\d{3})+|\d{1,2}(?:,\d{2})+,\d{3})(?:\.\d{1,2})?',raw):return None
        try:n=Decimal(raw.replace(',',''))*100
        except InvalidOperation:return None
        # "300 hundred" is rejected above; "300 or 500" has two matches.
        return int(n) if 0<n<=100000000 and n==int(n) else None
    parts=sorted(phrases+words)
    if not parts:return None
    if len(parts)==1:
        a,b,n=parts[0]
        if re.search(r'(?<!\w)(?:point|decimal|half|quarter|पॉइंट|दशांश|सवा|पौने|साडे|साढ़े)(?!\w)',s[:a]+' '+s[b:]):return None
        # Bare units following an unknown number must not be assumed to mean 100/1000.
        if s[a:b] in {'hundred','thousand','sau','सौ','hazaar','hazar','हजार','हज़ार'} and s[:a].strip() and not s[:a].rstrip().endswith(('₹','rs')):return None
        if re.search(r'(?<!\w)(?:minus|negative|माइनस|ऋण|उणे)(?!\w)',s):return None
        return n*100 if n>0 else None
    # Sum only adjacent descending English/Indic components; reject alternatives.
    total=parts[0][2]
    for (_,end,previous),(a,_,n) in zip(parts,parts[1:]):
        if not re.fullmatch(r'\s*(?:and\s*)?',s[end:a]) or previous<=n or previous<100 or (n>=100 and previous<1000):return None
        total+=n
    return total*100 if 0<total<=1000000 else None

class AmountCommand(BaseModel):text:str=Field(min_length=1,max_length=500)
@app.post('/api/amount')
def amount_only(b:AmountCommand):
    s=normalize_command(b.text).rstrip(' .!?।')
    if HYPOTHETICAL.match(s) or PROOF_MARKER.search(s):return {'amount':None,'reason':'unsafe'}
    if unsupported_currency(s):
        return {'amount':None, 'reason':'currency'}
    if DATE_RE.search(s):
        remaining = DATE_RE.sub(' ',s).strip()
        proposed = amount_only(AmountCommand(text=remaining))['amount'] if remaining else None
        return {'amount':None, 'reason':'date', 'proposed_amount':proposed}
    if UNIT_RE.search(s):
        return {'amount':None, 'reason':'quantity'}
    replacement=re.fullmatch(r'amount\s+(\d[\d,.]*)\s+(?:nahi|nahin|not|नहीं|नाही)\s*,?\s*(\d[\d,.]*)\s*(?:hai|is|है|आहे)?',s)
    if replacement:
        previous, revised=(parse_amount(value,exact=True) for value in replacement.groups())
        return {'amount':revised if previous else None,'previous_amount':previous}
    s=re.sub(r'^(?:no|nahi|nahin|नहीं|नाही)[,\s]+','',s)
    if PROHIBITION.search(s):
        return {'amount':None, 'reason':'unsafe'}
    s=re.sub(r'(?<![^\W\d_])inr(?![^\W\d_])', ' ', s).strip()
    s=re.sub(r'\s+(?:kar do|कर दो|करा|make it|कर दीजिए|कर द्या)$','',s)
    s=re.sub(r'^(?:make it|change it to|correct it to|change amount to|amount is|it is|रकम|रक्कम)\s+','',s)
    # A correction must be an amount-only utterance, not a new transaction.
    s=re.sub(r'^(?:'+CURRENCY+r')\s*','',s).strip()
    s=re.sub(r'\s+'+CURRENCY+r'$','',s).strip()
    s=re.sub(r'^₹\s*','',s).strip()
    s=re.sub(r'\s+(?:only|please|बस|फक्त)$','',s).strip()
    s=expand_compact_thousands(s)
    if s is None:
        return {'amount':None}
    if not re.fullmatch(r'[-+−]?\d[\d,]*(?:\.\d+)?',s):
        rest=PHRASE_RE.sub(' ',s)
        rest=WORD_RE.sub(' ',rest)
        if re.sub(r'\band\b|\s+','',rest):return {'amount':None}
    return {'amount':parse_amount(s,exact=True)}

def parse_local(text,people):
    s=re.sub(r'\s+', ' ', norm(text)); matches=[]; full=[]
    def matches_name(value):
        name=norm(value)
        return bool(name) and (contains(s,name) or any(
            contains(s,name+suffix) for suffix in ('ला','ने','च्या','चा','ची','चे','कडून','कडे')))
    for p in people:
        aliases=[a.strip() for a in p['aliases'].split('|') if a.strip()]
        if matches_name(p['name']) or any(' ' in a and matches_name(a) for a in aliases):
            full.append(p['id'])
        elif any(matches_name(a) for a in aliases+[p['name'].split()[0]]):
            matches.append(p['id'])
    # A full name disambiguates customers sharing its first name, but not other named people.
    full_first={norm(p['name'].split()[0]) for p in people if p['id'] in full}
    ids=list(dict.fromkeys(full+[p['id'] for p in people if p['id'] in matches and norm(p['name'].split()[0]) not in full_first]))
    query=has(s,['kitna','kitne','kitni','कितना','कितने','कितनी','किती','how much','how many','show','balance','बाकी','बकाया','baaki','baki','pending','थकबाकी','summary','सारांश','outstanding','किती बाकी','owes','owe','due','remaining','still owe','how much is left','कितने पैसे','किती पैसे','शिल्लक','बाकी किती','total due','how much does','hisab batao','hisaab batao','hisab dikhao','हिसाब बताओ','हिशोब सांगा'])
    today=has(s,['aaj','आज','today'])
    credit=has(s,['udhaar','udhar','उधार','उधारी','credit','udhhar','उधाराचे','उधारीचे','खाते उधार','on credit','lent','put it on the tab','on the tab','on account','on his account','on her account','add to his account','add to her account','add to his bill','add to her bill','खाते में जोड़','खाते में लिख','उधारीत','उधारीवर','बाकी में जोड़','khate mein jod','khate mein likh','account mein jod','account mein likh','account me jod','account me likh','खाते में लिखो','खाते में डालो','khate me jod','khate me likh','baki mein jod','udhari','udhari pe','उधारी पर','gave credit','give credit','gave on credit','add credit','add udhaar','udhar pe','udhaar pe','khata mein jod','khata me likh','खाते में डाल','उधार दिया','उधार दे दिया','उधारी दिली','उधार दिले','उधार द्या','credit sale','credit entry','sold on credit','sold on account','put on the tab','खात्यावर टाका','उधार पर','उधार पे','खाते में चढ़ा','khate me chadha'])
    repay=has(s,['wapas','wapis','वापस','repay','repaid','repayment','paid','payment','परत','जमा','collected','returned','received','receive','भरले','भरलेत','भरली','दिले परत','चुकाए','चुकाया','वसूल','vasool','settled','gave me','gave back','paid back','cleared','paid me','paid us','gave us','received from','money received','deposit','deposited','cash received','paise diye','paise mil gaye','got paid','got payment','got money','got cash','receive payment','recieved','recieve','was paid','paisa wapas','paise wapas','paise lautaye','paise diye hain','paise bhar diye','payment mila','payment kiya','payment diya','पैसे वापस','पैसे लौटाए','पैसे भर दिए','भुगतान','भरे','जमा केले','पैसे मिळाले','पैसे परत','भरले आहेत','jama','चुकता','पैसे मिले','पैसे जमा','पैसे दिले','रक्कम भरली','chuka diye','chuka diya','chukaye','lautaye','lauta diye','लौटाए','चुका दिए','चुकता किया','वापस किये','परत केले','फेडले','वसूल झाले','got back','got from','cash in','payment received'])
    if re.search(r'\b(?:got|received|receive|collected|collect)\s+(?:[₹\w,.]+\s+){1,12}from\b',s):repay=True
    incremental=bool(re.search(r'\b(?:owes me another|owes us another|owes another|add another)\b',s))
    if re.search(r'(?<!\w)खात्यावर\b.*(?<!\w)(?:टाका|लिहा|जोडा|नोंदवा)(?!\w)', s):
        credit=True
    if incremental and ids and parse_amount(s):credit=True
    if incremental and not has(s,['how much','how many','show']):query=False
    if has(s,['kitna lena hai','kitna paisa lena hai','kitna dena hai','कितना लेना है','कितने लेने हैं','किती येणे आहे','pura hisab','poora hisab','पूरा हिसाब','संपूर्ण हिशोब']):query=True
    if has(s,['खाते में','khate mein','khate me','account mein','account me']) and has(s,['जोड़','जोड़','लिख','जोड़ दो','लिख दो','jod do','likh do']):credit=True
    if any(suffix in s for suffix in ('कडून','kadun')) and has(s,['मिळाले','मिळाली','मिळाला','milale']):repay=True
    # Subject-marked Hindi repayments: 'Ramesh ne 500 rupaye diye'.
    if not credit and ids and re.search(r'(?:\bne\b|(?<!\w)ने(?!\w))',s) and has(s,['diye','diya','दिए','दिये','दिया']) and parse_amount(s):repay=True
    today_ledger = today and not ids and (credit or repay or has(s,[
        'business','ledger','shop','balance','pending','outstanding','बकाया','थकबाकी',
        'hisab','hisaab','हिसाब','हिशोब','दुकान']))
    if today and not ids and not today_ledger:
        return {'intent':'unknown','ids':ids,'amount':None}
    if (query and not ((credit or repay) and parse_amount(s) and not has(s,['kitna','kitne','kitni','कितना','कितने','कितनी','किती','how much','how many','show','owes','owe']))) or (today_ledger and not parse_amount(s)):
        return {'intent':'today' if today_ledger else 'pending' if not ids and has(s,['pending','बकाया','थकबाकी','outstanding','owes','owe']) else 'balance','ids':ids,'amount':None}
    return {'intent':'credit' if credit and not repay else 'repayment' if repay and not credit else 'unknown','ids':ids,'amount':parse_amount(s)}

def suggested_customers(text, people):
    tokens = norm(text).split()
    tokens = [t.strip('.,?!।') for t in tokens if len(t.strip('.,?!।')) >= 3]
    ranked = []
    for p in people:
        aliases = [norm(p['name'].split()[0]),norm(p['name'])] + [norm(a) for a in p['aliases'].split('|') if a]
        score = max((SequenceMatcher(None,t,a).ratio() for t in tokens for a in aliases if len(a)>=3 and ' ' not in a), default=0)
        if score >= .72: ranked.append((score,p['id']))
    return [i for _,i in sorted(ranked,reverse=True)[:4]]

def unsafe_command(normalized,undated):
    return bool(HYPOTHETICAL.match(normalized) or PROHIBITION.search(normalized)) or has(undated,['do not',"don't",'not now','never','not','no credit','no payment','mat','मत','नको','नहीं जोड़','नहीं लिख','if','agar','अगर','जर','and then','और फिर','आणि मग','will pay','might pay','might repay','may pay','may repay','will repay','will receive','will give','going to pay','dega','degi','देगा','देगी','देणार','promise','वादा','वचन','maybe','perhaps','shayad','शायद','कदाचित','nahi','nahin','नहीं','नही','नाही','tomorrow','उद्या','next week','next month','अगले हफ्ते','अगले महीने','then paid','then received'])

@app.post('/api/interpret')
def interpret(b:Command):
    with engine.connect() as c:
        people=[dict(r) for r in c.execute(select(customers)).mappings()];stats=snapshot(c)
    normalized = normalize_command(b.text)
    undated = DATE_RE.sub(' ', normalized)
    result=parse_local(undated,people);source='Local parser'
    ids=result['ids'];intent=result['intent'];amount=result['amount']
    # Avoid interpreting negated, hypothetical or multiple-action utterances as a write.
    unsafe=unsafe_command(normalized,normalized if b.purpose=='promise' else undated) or PROOF_MARKER.search(normalized.rstrip(' .!?।'))
    if unsafe and b.purpose=='promise':
        return dict(source=source,intent='unknown',amount=amount,candidates=[p for p in stats['customers'] if p['id'] in ids],suggested=False,contextual=False,status='clarify',reason='promise')
    if unsafe:
        return dict(source=source,intent='unknown',amount=None,candidates=[],suggested=False,contextual=False,status='clarify',reason='unsafe')
    itemized=sale_terms(normalized,people) if b.purpose=='command' else None
    if itemized is not None:
        if DATE_RE.search(normalized):itemized={}
        return dict(source=source,status='sale' if itemized else 'clarify',reason='sale_terms',sale=itemized)
    # A credit can be granted by the shop. An outgoing payment is not a
    # customer's repayment, even if a known customer's name follows it.
    if intent != 'credit' and (OUTGOING_PAYMENT.search(undated) or (
            ids and re.search(r'\b(?:paid|sent|transferred|returned)\s+(?:\S+\s+){0,7}to\b', undated)
            and not has(undated,['to me','to us','to the shop','to our shop']))):
        return dict(source=source,intent='unknown',amount=None,candidates=[],suggested=False,
                    contextual=False,status='clarify',reason='intent')
    if unsupported_currency(normalized):
        found=[p for p in stats['customers'] if p['id'] in ids]
        return dict(source=source,intent=intent if intent in ('credit','repayment') else 'unknown',
                    amount=None,candidates=found,suggested=False,contextual=False,status='clarify',reason='amount')
    personal_balance=PERSONAL_BALANCE.fullmatch(undated.strip().rstrip(' .!?।'))
    if personal_balance:
        intent='balance'
    # A contextual financial turn must contain a closed pronoun form and a
    # strictly validated amount. Extra text could refer to a different person.
    contextual=False
    turn=normalized.rstrip(' .!?।')
    context_credit=next((match for pattern in CONTEXT_CREDIT if (match:=pattern.fullmatch(turn))),None)
    if context_credit and not ids:
        intent='credit'
        credit_terms=context_credit[1]
        if amount is None and has(credit_terms,['or','ya','या','किंवा']):
            return dict(source=source,intent=intent,amount=None,candidates=[],suggested=False,
                        contextual=False,status='clarify',reason='amount')
    if not ids and b.context_id and any(p['id']==b.context_id for p in people):
        repayment_patterns=(
            r'(?:usne|उसने|त्याने|तिने)\s+(?:(?:abhi|अभी|also|just|आता|आणखी|aur|और)\s+)?(.+?)\s+(?:wapas|wapis|वापस|परत)\s+(?:(?:bhi|भी)\s+)?(?:diye|दिए|दिये|दिले)',
            r'(?:he|she|they)\s+(?:(?:just|already)\s+)?(?:returned|paid back|repaid|paid|gave back)\s+(?:another\s+)?(.+)',
        )
        if intent=='repayment' and amount is not None:
            for pattern in repayment_patterns:
                followup=re.fullmatch(pattern,turn)
                if followup and amount_only(AmountCommand(text=followup[1]))['amount']==amount:
                    contextual=True
                    break
        if intent=='credit' and context_credit and amount is not None:
            contextual=amount_only(AmountCommand(text=context_credit[1]))['amount']==amount
        if intent=='balance' and personal_balance:
            contextual=True
        if contextual:
            ids=[b.context_id]
    separate_named_clause = re.search(
        r'\d[\d,.]*\s+(?:and|aur|और|आणि)\s+[^\d,;.!?]{1,60}\s+(?:ko|को)\s+[₹\s]*\d',
        undated)
    if amount is None and (separate_named_clause or
                           len(ids)>1 and has(undated,['and','aur','और','आणि'])):
        return dict(source=source,intent='unknown',amount=None,candidates=[],suggested=False,contextual=False,
                    status='clarify',reason='multiple')
    found=[p for p in stats['customers'] if p['id'] in ids]
    suggestions=[] if found else [p for p in stats['customers'] if p['id'] in suggested_customers(b.text,people)]
    base=dict(source=source,intent=intent,amount=amount,candidates=found or suggestions,suggested=not found and bool(suggestions),contextual=contextual)
    if intent=='today':return dict(base,status='answer',stats=stats)
    if intent=='pending':return dict(base,status='answer',stats=stats)
    if intent=='balance' and len(found)==1:return dict(base,status='answer',customer=found[0])
    if intent=='balance':return dict(base,status='clarify',reason='customer')
    if undated != normalized and b.purpose != 'promise':
        return dict(base,status='clarify',reason='date')
    if intent not in ('credit','repayment'):return dict(base,status='clarify',reason='intent')
    if len(found)!=1:return dict(base,status='clarify',reason='customer')
    if amount is None:return dict(base,status='clarify',reason='amount')
    return dict(base,status='ready',customer=found[0])

class CompareSpeech(BaseModel):
    transcripts:list[str]=Field(min_length=2,max_length=9)
    context_id:str|None=None
    amount_reply:bool=False

@app.post('/api/voice/compare')
def compare_speech(b:CompareSpeech):
    if any(not t.strip() or len(t)>500 for t in b.transcripts):return {'agree':False}
    if b.amount_reply:
        amounts=[amount_only(AmountCommand(text=t))['amount'] for t in b.transcripts]
        return {'agree':bool(amounts[0]) and len(set(amounts))==1}
    signatures=[]
    for t in b.transcripts:
        r=interpret(Command(text=t,context_id=b.context_id))
        if not b.amount_reply and r['status']=='sale':
            sale=r['sale']
            signatures.append(('sale',sale['customer_id'],sale['product_id'],sale['quantity']))
            continue
        if r['status'] not in ('ready','answer') or r.get('suggested'):return {'agree':False}
        if r['intent'] in ('credit','repayment','balance'):
            if len(r['candidates'])!=1:return {'agree':False}
            signatures.append((r['intent'],r['candidates'][0]['id'],r['amount']))
        else:signatures.append((r['intent'],None,None))
    return {'agree':len(set(signatures))==1}

# Smart Khata: profile settings, commitments, immutable receipts and portable data.
class ProfileIn(BaseModel):
    aliases:str=Field(default='',max_length=400)
    credit_limit:StrictInt|None=Field(default=None,ge=0,le=100000000)
@app.post('/api/customers/{i}/profile')
def save_profile(i:str,b:ProfileIn):
    aliases='|'.join(dict.fromkeys(a.strip() for a in re.split(r'[|,]',b.aliases) if a.strip()))
    with engine.begin() as c:
        c.execute(sql_text('BEGIN IMMEDIATE'))
        if not c.execute(select(customers.c.id).where(customers.c.id==i)).scalar():raise HTTPException(404,'Customer not found.')
        c.execute(update(customers).where(customers.c.id==i).values(aliases=aliases))
        c.execute(delete(profiles).where(profiles.c.customer_id==i))
        c.execute(insert(profiles).values(customer_id=i,credit_limit=b.credit_limit))
    return {'status':'saved'}

class PromiseIn(BaseModel):
    customer_id:str
    amount:StrictInt=Field(gt=0,le=100000000)
    due:date
    confirm:StrictBool
@app.post('/api/promises')
def create_promise(b:PromiseIn):
    if not b.confirm:raise HTTPException(400,'Confirm the payment promise.')
    if b.due<datetime.now(IST).date():raise HTTPException(400,'Choose today or a future date.')
    with engine.begin() as c:
        c.execute(sql_text('BEGIN IMMEDIATE'))
        if not c.execute(select(customers.c.id).where(customers.c.id==b.customer_id)).scalar():raise HTTPException(404,'Customer not found.')
        if b.amount>balance(c,b.customer_id):raise HTTPException(400,'Promise exceeds outstanding credit.')
        same=c.execute(select(promises.c.id).where(promises.c.customer_id==b.customer_id,promises.c.amount==b.amount,promises.c.due==b.due.isoformat(),promises.c.status=='open')).scalar()
        if same:return {'id':same,'status':'open'}
        i=uid();c.execute(insert(promises).values(id=i,customer_id=b.customer_id,amount=b.amount,due=b.due.isoformat(),status='open'))
    return {'id':i,'status':'open'}
class PromiseClose(BaseModel):
    status:str
    confirm:StrictBool
@app.post('/api/promises/{i}/close')
def close_promise(i:str,b:PromiseClose):
    if not b.confirm or b.status not in ('fulfilled','cancelled'):raise HTTPException(400,'Confirm a valid promise status.')
    with engine.begin() as c:
        if not c.execute(update(promises).where(promises.c.id==i,promises.c.status=='open').values(status=b.status)).rowcount:raise HTTPException(409,'Promise is not open.')
    return {'status':b.status}

@app.get('/api/receipts/{i}')
def receipt(i:str):
    with engine.connect() as c:
        e=c.execute(select(entries,customers.c.name).join(customers).where(entries.c.id==i)).mappings().first()
        if not e:raise HTTPException(404,'Entry not found.')
        r=c.execute(select(receipts).where(receipts.c.entry_id==i)).mappings().first()
        original=c.execute(select(reversals.c.original_id).where(reversals.c.draft_id==i)).scalar()
        reversed_=bool(c.execute(select(reversals.c.original_id).where(reversals.c.original_id==i)).scalar())
        return dict(e,before=r['before'] if r else None,after=r['after'] if r else None,reversal_of=original,reversed=reversed_,receipt_id='HB-'+i)

# JSON format deliberately includes only validated ledger tables, not executable SQL or files.
BACKUP_TABLES=(customers,entries,drafts,reversal_requests,reversals,profiles,promises,receipts,draft_operations)
@app.get('/api/backup',dependencies=[Depends(require_demo_admin)])
def backup():
    with engine.connect() as c:
        c.execute(sql_text('BEGIN'))
        if c.execute(select(sale_items.c.draft_id).limit(1)).scalar():
            raise HTTPException(409,'Ledger-only backups cannot export itemized sales in this preview.')
        tables={t.name:[dict(r) for r in c.execute(select(t)).mappings()] for t in BACKUP_TABLES}
    saved={d['id'] for d in tables[drafts.name] if d['status']=='saved'}
    tables[drafts.name]=[d for d in tables[drafts.name] if d['id'] in saved]
    tables[reversal_requests.name]=[r for r in tables[reversal_requests.name] if r['draft_id'] in saved]
    tables[draft_operations.name]=[r for r in tables[draft_operations.name] if r['draft_id'] in saved]
    payload=json.dumps({'format':'hisabbol-7','created':now(),'tables':tables},ensure_ascii=False)
    return Response(payload,media_type='application/json',headers={'Content-Disposition':'attachment; filename="hisabbol-backup.json"','Cache-Control':'no-store'})
class RestoreIn(BaseModel):
    backup:dict
    confirm:StrictBool

def validate_backup(b):
    def require(ok):
        if not ok:raise HTTPException(400,'Invalid or inconsistent HisabBol backup. Nothing was changed.')
    require(b.get('format') in ('hisabbol-6','hisabbol-7') and isinstance(b.get('tables'),dict))
    rows=b['tables']
    if b.get('format')=='hisabbol-6':
        rows=dict(rows)
        rows[draft_operations.name]=[]
    require(set(rows)=={t.name for t in BACKUP_TABLES})
    require(all(isinstance(v,list) for v in rows.values()) and sum(map(len,rows.values()))<=50000)
    maps={}
    for t in BACKUP_TABLES:
        seen={};pk=list(t.primary_key.columns)[0].name
        for r in rows[t.name]:
            require(isinstance(r,dict) and set(r)==set(t.columns.keys()))
            for col in t.columns:
                v=r[col.name]
                if v is None:require(col.nullable);continue
                if isinstance(col.type,Integer):require(type(v) is int and 0<=v<=10**12)
                else:require(isinstance(v,str) and len(v)<= (col.type.length or 1000))
            require(r[pk] and r[pk] not in seen);seen[r[pk]]=r
        maps[t.name]=seen
    C,E,D,Q,R,P,M,B,O=[maps[t.name] for t in BACKUP_TABLES]
    require(bool(C) and len({norm(x['name']) for x in C.values()})==len(C) and all(len(x['name'].strip())>=2 for x in C.values()))
    sums={i:0 for i in C}
    for x in E.values():
        require(x['customer_id'] in C and x['kind'] in ('credit','repayment') and 0<x['amount']<=100000000)
        try:require(datetime.fromisoformat(x['created']).tzinfo is not None)
        except (ValueError,TypeError):require(False)
        sums[x['customer_id']]+=x['amount']*(1 if x['kind']=='credit' else -1)
    require(all(v>=0 for v in sums.values()))
    for i,d in D.items():
        require(d['status']=='saved' and i in E and all(d[k]==E[i][k] for k in ('customer_id','kind','amount')))
    operation_ids=set()
    for operation in O.values():
        require(operation['draft_id'] in D and operation['draft_id'] not in operation_ids)
        target=D[operation['draft_id']]
        fingerprint=operation['fingerprint'].split(':')
        require((fingerprint==['create',target['customer_id'],target['kind'],str(target['amount'])]) or
                (len(fingerprint)==5 and fingerprint[0]=='correct' and fingerprint[2:]==[target['customer_id'],target['kind'],str(target['amount'])]))
        operation_ids.add(operation['draft_id'])
    require(all(i in D for i,x in E.items() if x['note'] in ('Confirmed transaction','Reversal')))
    used=set()
    for i,r in R.items():
        j=r['draft_id'];require(i in E and j in D and j not in used and i!=j and j in Q and Q[j]['original_id']==i)
        require(E[i]['note']=='Confirmed transaction' and E[j]['note']=='Reversal' and E[i]['kind']!=E[j]['kind'] and E[i]['amount']==E[j]['amount'] and E[i]['customer_id']==E[j]['customer_id']);used.add(j)
    require(set(Q)==used and all(i in used for i,x in E.items() if x['note']=='Reversal'))
    for i,p in P.items():require(i in C and (p['credit_limit'] is None or p['credit_limit']<=100000000))
    for q in M.values():
        require(q['customer_id'] in C and q['status'] in ('open','fulfilled','cancelled') and 0<q['amount']<=100000000)
        try:date.fromisoformat(q['due'])
        except ValueError:require(False)
    for i,r in B.items():require(i in E and r['after']-r['before']==E[i]['amount']*(1 if E[i]['kind']=='credit' else -1))
    require(all(r['draft_id'] in D for r in O.values()))
    return rows
@app.post('/api/restore',dependencies=[Depends(require_demo_admin)])
def restore(b:RestoreIn):
    if not b.confirm:raise HTTPException(400,'Explicit restore confirmation required.')
    rows=validate_backup(b.backup)
    with engine.begin() as c:
        c.execute(sql_text('BEGIN IMMEDIATE'))
        if c.execute(select(sale_items.c.draft_id).limit(1)).scalar():
            raise HTTPException(409,'Ledger-only restore cannot overwrite itemized sales in this preview.')
        for t in reversed(BACKUP_TABLES):c.execute(delete(t))
        for t in BACKUP_TABLES:
            if rows[t.name]:c.execute(insert(t),rows[t.name])
    return {'status':'restored'}

@app.get('/api/evaluation',dependencies=[Depends(require_demo_admin)])
def evaluation():
    with engine.connect() as c:
        stats=snapshot(c)
        integrity=c.execute(sql_text('PRAGMA integrity_check')).scalar()
        saved=c.execute(select(func.count()).select_from(drafts).where(drafts.c.status=='saved')).scalar()
        pending=c.execute(select(func.count()).select_from(drafts).where(drafts.c.status=='pending')).scalar()
        links=c.execute(select(func.count()).select_from(reversals)).scalar()
    return {'integrity':integrity,'saved_drafts':saved,'pending_drafts':pending,'reversals':links,'customers':len(stats['customers']),'entries':len(stats['history']),'key_free':True}

@app.post('/api/reset-sandbox',dependencies=[Depends(require_demo_admin)])
def reset_sandbox(b:SandboxReset):
    if not workspace.get():raise HTTPException(403,'Only the isolated demo workspace can be reset.')
    if not b.confirm:raise HTTPException(400,'Explicit reset confirmation required.')
    with engine.begin() as c:
        c.execute(sql_text('BEGIN IMMEDIATE'))
        c.execute(delete(sale_items))
        c.execute(delete(products))
        for t in reversed(BACKUP_TABLES):c.execute(delete(t))
        seed(c)
        seed_catalogue(c)
    return {'status':'reset'}

@app.get('/api/closing')
def closing(day:str|None=None):
    today=datetime.now(IST).date()
    try: target=date.fromisoformat(day) if day else today
    except ValueError:raise HTTPException(400,'Invalid report date.')
    if target>today:raise HTTPException(400,'Report date cannot be in the future.')
    with engine.connect() as c:
        c.execute(sql_text('BEGIN'))
        stats=snapshot(c,full_history=True,as_of=today)
    rows=[t for t in stats['history'] if t['created'][:10]==target.isoformat()]
    totals=entry_totals(rows)
    delta=lambda t:t['amount'] if t['kind']=='credit' else -t['amount']
    outstanding=sum(delta(t) for t in stats['history'] if t['created'][:10]<=target.isoformat())
    return dict(date=target.isoformat(),**totals,outstanding=outstanding,opening=outstanding-totals['credit']+totals['collected'],customers=len({t['customer_id'] for t in rows}),reversals=sum(bool(t['reversal_of']) for t in rows),workspace='sandbox' if workspace.get() else 'main')

@app.get('/api/care')
def care():
    today=datetime.now(IST).date()
    with engine.connect() as c:
        c.execute(sql_text('BEGIN'))
        return care_report(snapshot(c,full_history=True,as_of=today),today)

def care_report(s,as_of):
    today=as_of.isoformat()
    upcoming=[p for p in s['promises'] if p['status']=='open']
    limits=[p for p in s['customers'] if p['credit_limit'] is not None and p['balance']>0 and p['balance']*100>=p['credit_limit']*80]
    # FIFO ageing: allocate each repayment to the oldest open credit; ignore reversed pairs.
    from collections import deque
    queues={p['id']:deque() for p in s['customers']}
    for t in reversed(s['history']):
        if t['reversed'] or t['reversal_of']:continue
        q=queues[t['customer_id']]
        if t['kind']=='credit':q.append([t['created'][:10],t['amount']])
        else:
            remaining=t['amount']
            while remaining and q:
                used=min(remaining,q[0][1]);remaining-=used;q[0][1]-=used
                if not q[0][1]:q.popleft()
    cutoff=(as_of-timedelta(days=30)).isoformat()
    # Report only accounts whose FIFO allocation reconciles to their actual ledger.
    aged=[dict(id=p['id'],name=p['name'],amount=sum(a for d,a in queues[p['id']] if d<cutoff)) for p in s['customers'] if sum(a for d,a in queues[p['id']])==p['balance']]
    return dict(today=[p for p in upcoming if p['due']==today],missed=[p for p in upcoming if p['due']<today],upcoming=[p for p in upcoming if p['due']>today],limits=limits,aged=[p for p in aged if p['amount']>0],this_week=sum(x['collected'] for x in s['month'][-7:]),last_week=sum(x['collected'] for x in s['month'][-14:-7]))

@app.get('/api/briefing')
def briefing():
    today=datetime.now(IST).date()
    with engine.connect() as c:
        c.execute(sql_text('BEGIN'))
        stats=snapshot(c,full_history=True,as_of=today)
        care_data=care_report(stats,today)
        stock=inventory(c)
        itemized=[dict(r) for r in c.execute(select(products.c.name,func.sum(sale_items.c.quantity).label('quantity'),
                         func.sum(entries.c.amount).label('value')).select_from(sale_items.join(products).join(entries)
                         .outerjoin(reversals,reversals.c.original_id==entries.c.id))
                         .where(entries.c.created.startswith(today.isoformat()),reversals.c.original_id.is_(None))
                         .group_by(products.c.id,products.c.name)
                         .order_by(func.sum(sale_items.c.quantity).desc(),products.c.name)).mappings()]
    due=sorted(care_data['today'],key=lambda p:(-p['amount'],p['name'],p['id']))
    priorities=sorted(care_data['aged'],key=lambda p:(-p['amount'],p['name'],p['id']))
    highest=stats['top'][0] if stats['top'] else None
    overdue=sorted(care_data['missed'],key=lambda p:(p['due'],-p['amount'],p['name'],p['id']))
    return {
        'date':today.isoformat(),'credit':stats['credit'],'collected':stats['collected'],
        'itemized_sales':itemized,'itemized_total':sum(row['value'] for row in itemized),'inventory':stock,
        'entries_today':stats['count'],'outstanding':stats['outstanding'],
        'outstanding_customers':stats['pending_count'],
        'highest':{'name':highest['name'],'balance':highest['balance']} if highest else None,
        'due_count':len(due),'due_amount':sum(p['amount'] for p in due),
        'due_promises':[{'name':p['name'],'amount':p['amount']} for p in due[:3]],
        'overdue_count':len(overdue),'overdue_amount':sum(p['amount'] for p in overdue),
        'overdue_promises':[{'name':p['name'],'amount':p['amount'],'due':p['due']} for p in overdue[:3]],
        'priority_count':len(priorities),
        'priorities':[{'name':p['name'],'aged':p['amount']} for p in priorities[:3]],
    }

ADVICE_NUMBER=r'(?P<amount>[0-9][0-9,]*(?:\.[0-9]{1,2})?)'
ADVICE_CURRENCY=r'(?:rupees?|rs\.?|rupay(?:e|a)?|रुपये|रुपए|रुपया|रुपयांचा|रुपयांचे|रु)'
HYPOTHETICAL=re.compile(r"^(?:what if|suppose|imagine|hypothetically|if|agar|अगर|यदि|जर)(?:\s|$)")

def adviser_request(text):
    specs=(
        ('budget',r'(?:what should i restock with a budget of|plan restocking with|what if my restocking budget is)\s+'+ADVICE_NUMBER+r'(?:\s+'+ADVICE_CURRENCY+r')?'),
        ('budget',r'(?:mere paas|मेरे पास|माझ्याकडे)\s+'+ADVICE_NUMBER+r'\s+'+ADVICE_CURRENCY+
                  r'\s*(?:(?:hain?|हैं|है|आहेत)\s*)?[, ]*\s*(?:kya stock mangwau[n]?|क्या स्टॉक मंगवाऊ[ँं]?|कोणता माल मागवू)'),
        ('budget',r'(?:stock ka budget|स्टॉक का बजट|साठ्याचे बजेट)\s+'+ADVICE_NUMBER+r'(?:\s+'+ADVICE_CURRENCY+r')?'),
        ('recover',r'(?:how would collecting|if i collect)\s+'+ADVICE_NUMBER+r'\s+'+ADVICE_CURRENCY+r'\s+help (?:me )?restock'),
        ('payment',r'(?:agar|अगर|यदि|जर|what if)\s+(?P<name>.+?)\s+(?:pays?\s+)?'+ADVICE_NUMBER+r'\s+'+ADVICE_CURRENCY+
                   r'(?:\s*(?:de toh|de to|दे तो|दे तर|दिले तर))?'),
        ('sale',r'(?:what if i sell|agar main|अगर मैं|जर मी)\s+(?P<quantity>\S+)\s+(?:more\s+)?(?P<product>.+?)(?:\s+(?:aur bechu[n]?|और बेचूँ|आणखी विकले तर))?'),
    )
    for kind,pattern in specs:
        match=re.fullmatch(pattern,text)
        if match:
            fields=match.groupdict()
            if 'amount' in fields:
                raw=fields['amount']
                fields['amount']=0 if re.fullmatch(r'0(?:\.0{1,2})?',raw) else parse_amount(raw,exact=True)
                if fields['amount'] is None:return {'kind':'unsupported'}
            return dict(fields,kind=kind,simulation=bool(HYPOTHETICAL.match(text)))
    if text in ('hisabrecover','how can collections help fund restocking','who should i follow up with to restock',
                'baki vasooli se stock kaise mangwau','बकाया वसूली से स्टॉक कैसे मंगवाऊँ','वसुलीतून साठा कसा भरू'):
        return {'kind':'recover','simulation':False}
    if text in ('kitne paise lagenge stock mangwane mein','kitne paise lagenge stock mangwane me',
                'how much will it cost to restock','स्टॉक मंगाने में कितने पैसे लगेंगे','माल मागवायला किती खर्च येईल'):
        return {'kind':'cost','simulation':False}
    if HYPOTHETICAL.match(text):
        return {'kind':'unsupported','simulation':True}
    return None


@app.post('/api/advisor')
def business_advisor(command:Command):
    text=normalize_command(command.text).rstrip(' .!?।')
    request=adviser_request(text)
    if not request or request['kind']=='unsupported':
        return {'kind':'unsupported','simulation':bool(HYPOTHETICAL.match(text))}
    kind=request['kind']
    with engine.connect() as c:
        c.execute(sql_text('BEGIN'))
        stock=inventory(c)
        if kind in ('budget','cost'):
            return dict(request,plan=purchase_plan(stock,request.get('amount')))
        if kind=='sale':
            product=next((p for p in stock if request['product'] in PRODUCT_ALIASES.get(p['id'],())),None)
            raw=request['quantity']
            quantity=int(raw) if re.fullmatch(r'[0-9]{1,6}',raw) else NUMBER_WORDS.get(raw)
            if not product or not quantity or quantity>10000:
                return {'kind':'unsupported','simulation':True}
            feasible=quantity<=product['stock']
            return dict(request,product=product['name'],quantity=quantity,stock=product['stock'],
                        projected_stock=product['stock']-quantity if feasible else None,
                        sale_value=quantity*product['sell'] if feasible else None)
        today=datetime.now(IST).date()
        stats=snapshot(c,full_history=True,as_of=today)
        care_data=care_report(stats,today) if kind=='recover' else None
    estimate=purchase_plan(stock)
    if kind=='payment':
        matches=[p for p in stats['customers'] if request['name'] in {
            norm(p['name']),norm(p['name'].split()[0]),*(norm(alias) for alias in p['aliases'].split('|') if alias)}]
        if len(matches)!=1:
            return {'kind':'customer_needed','simulation':True}
        customer=matches[0]
        feasible=0<request['amount']<=customer['balance']
        return dict(request,name=customer['name'],balance=customer['balance'],
                    projected_balance=customer['balance']-request['amount'] if feasible else None,
                    plan=purchase_plan(stock,request['amount']) if feasible else None)
    overdue=sorted(care_data['missed'],key=lambda p:(p['due'],-p['amount'],p['name'],p['id']))
    aged=sorted(care_data['aged'],key=lambda p:(-p['amount'],p['name'],p['id']))
    target=min(request.get('amount',estimate['estimated_cost']),estimate['estimated_cost'])
    candidates=collection_candidates(stats['customers'],overdue,aged,stats['top'],target)
    possible=sum(p['amount'] for p in candidates)
    return dict(request,estimate=estimate['estimated_cost'],collected=stats['collected'],
                candidates=candidates,plan=purchase_plan(stock,request.get('amount',possible)))

PROOF_MARKER=re.compile(
    r"^(?:check physical stock|verify (?:my )?stock|mera stock verify karo|hisabproof|"
    r"explain(?:\s|$)|(?:correct(?: the)? count|count correction|ginti sudharo|गिनती सुधारो|मोजणी दुरुस्त करा)(?:\s|$))"
    r"|(?:stock check karo|स्टॉक चेक करो|साठा तपासा|ka stock itna kaise hua|"
    r"ka itna udhaar kaise hua|का इतना उधार कैसे हुआ|चा साठा कसा झाला)$")
PROOF_CORRECTION=re.compile(r'(?:correct(?: the)? count(?: to)?|count correction|ginti sudharo|गिनती सुधारो|मोजणी दुरुस्त करा)\s+(?P<count>\S+)')
PROOF_COUNT=(
    re.compile(r'check physical stock\s*:?\s*(?P<count>\S+)\s+(?P<product>.+)'),
    re.compile(r'(?P<product>.+?)\s+(?:ke|के|चे)\s+(?P<count>\S+)\s+(?:packets?|packs?|bags?|bottles?|bars?|पैकेट|पाकिटे)?\s*(?:hain|hai|हैं|आहेत)?\s*[, ]*\s*(?:stock check karo|स्टॉक चेक करो|साठा तपासा)'),
)
PROOF_STOCK=(
    re.compile(r"explain (?P<product>.+?)(?:'s)? stock"),
    re.compile(r'(?P<product>.+?) (?:ka stock itna kaise hua|चा साठा कसा झाला)'),
)
PROOF_CUSTOMER=(
    re.compile(r"explain (?P<name>.+?)(?:'s)? outstanding balance"),
    re.compile(r'(?P<name>.+?) (?:ka itna udhaar kaise hua|का इतना उधार कैसे हुआ)'),
)

class ProofCommand(Command):
    product_context:str|None=Field(default=None,max_length=32)

def proof_count(value):
    if value in ('zero','shunya','शून्य'):return 0
    if re.fullmatch(r'[0-9]{1,6}',value):return int(value)
    return NUMBER_WORDS.get(value,{'sixteen':16,'seventeen':17,'eighteen':18,'nineteen':19}.get(value))

def recorded_movements():
    movement=entries.outerjoin(reversals,reversals.c.draft_id==entries.c.id)
    movement=movement.outerjoin(sale_items,sale_items.c.entry_id==func.coalesce(reversals.c.original_id,entries.c.id))
    movement=movement.outerjoin(products,products.c.id==sale_items.c.product_id)
    return select(entries,reversals.c.original_id,sale_items.c.quantity,sale_items.c.product_id,products.c.name.label('product')
                  ).select_from(movement).order_by(entries.c.created.desc(),entries.c.id.desc())

def proof_evidence(rows):
    return [{'date':r['created'][:10],'ref':r['id'][:8],'kind':r['kind'],'amount':r['amount'],
             'opening':r['note']=='Demo opening credit','reversal':bool(r['original_id']),
             'units':r['quantity'],'product':r['product']} for r in rows[:4]]

@app.post('/api/proof')
def business_proof(command:ProofCommand):
    text=normalize_command(command.text).rstrip(' .!?।')
    correction=PROOF_CORRECTION.fullmatch(text)
    count_terms=next((m for p in PROOF_COUNT if (m:=p.fullmatch(text))),None)
    stock_terms=next((m for p in PROOF_STOCK if (m:=p.fullmatch(text))),None)
    customer_terms=next((m for p in PROOF_CUSTOMER if (m:=p.fullmatch(text))),None)
    if not (correction or count_terms or stock_terms or customer_terms):
        return {'kind':'count_needed'}
    with engine.connect() as c:
        c.execute(sql_text('BEGIN'))
        if customer_terms:
            name=customer_terms['name']
            people=c.execute(select(customers)).mappings()
            matches=[p for p in people if name in {norm(p['name']),norm(p['name'].split()[0]),
                       *(norm(a) for a in p['aliases'].split('|') if a)}]
            if len(matches)!=1:return {'kind':'customer_needed'}
            person=matches[0]
            rows=c.execute(recorded_movements().where(entries.c.customer_id==person['id'])).mappings().all()
            opening=[r for r in rows if r['note']=='Demo opening credit']
            later=[r for r in rows if not r['original_id'] and r['note']!='Demo opening credit']
            adjustments=sum(r['amount'] if r['kind']=='credit' else -r['amount'] for r in rows if r['original_id'])
            return {'kind':'customer','name':person['name'],'balance':balance(c,person['id']),
                    'opening':sum(r['amount'] for r in opening) if opening else None,
                    'credit':sum(r['amount'] for r in later if r['kind']=='credit'),
                    'payments':sum(r['amount'] for r in later if r['kind']=='repayment'),
                    'adjustments':adjustments,'count':len(rows),'evidence':proof_evidence(rows)}
        if correction:
            if not command.product_context:return {'kind':'count_needed'}
            product_ids=[command.product_context]
        else:
            product_name=(count_terms or stock_terms)['product']
            product_ids=[product_id for product_id,aliases in PRODUCT_ALIASES.items() if product_name in aliases]
        catalogue=c.execute(select(products).where(products.c.id.in_(product_ids))).mappings().all()
        if len(catalogue)!=1:return {'kind':'product_needed'}
        product=catalogue[0]
        rows=c.execute(recorded_movements().where(sale_items.c.product_id==product['id'])).mappings().all()
        evidence=proof_evidence(rows)
        result={'id':product['id'],'name':product['name'],'expected':product['stock'],
                'units_sold':sum(r['quantity'] for r in rows if not r['original_id']),
                'units_restored':sum(r['quantity'] for r in rows if r['original_id']),
                'evidence':evidence}
        if stock_terms:return dict(result,kind='stock')
        reported=proof_count((correction or count_terms)['count'])
        if reported is None:return {'kind':'count_needed'}
        return dict(result,kind='count',reported=reported,difference=reported-product['stock'])

app.mount('/',StaticFiles(directory=ROOT/'static',html=True),name='web')
