import os, re, uuid, unicodedata, json, html
from datetime import date
from fastapi.responses import Response
from sqlalchemy import delete
from datetime import datetime, timezone, timedelta
from decimal import Decimal, InvalidOperation
from pathlib import Path
from contextlib import asynccontextmanager
from contextvars import ContextVar
from starlette.responses import RedirectResponse
from fastapi import FastAPI, HTTPException
from difflib import SequenceMatcher
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field, StrictInt, StrictBool
from sqlalchemy import text as sql_text, create_engine, MetaData, Table, Column, String, Integer, ForeignKey, select, func, insert, update, case

ROOT=Path(__file__).resolve().parent
DB_PATH=Path(os.getenv('HISABBOL_DB_PATH') or ROOT / 'hisabbol.db').resolve()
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
# A reversal is an immutable opposite entry linked to its original.
IST=timezone(timedelta(hours=5,minutes=30))
def now(): return datetime.now(IST).isoformat(timespec='seconds')
def uid(): return uuid.uuid4().hex
def norm(s):
    s=unicodedata.normalize('NFKC',s).casefold()
    return ''.join(str(unicodedata.decimal(c)) if c.isdecimal() else c for c in s).strip()
def money(n): return f'₹{n/100:,.2f}'.removesuffix('.00')
def initialize():
    m.create_all(demo_engine if workspace.get() else main_engine)
    with engine.begin() as c:
        c.execute(sql_text('BEGIN IMMEDIATE'))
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
app=FastAPI(title='HisabBol',lifespan=lifespan)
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
        response=await call_next(request)
        if '/api/' in path: response.headers['Cache-Control']='no-store'
        return response
    finally: workspace.reset(token)


def balance(c,i):
    return c.execute(select(func.coalesce(func.sum(case((entries.c.kind=='credit',entries.c.amount),else_=-entries.c.amount)),0)).where(entries.c.customer_id==i)).scalar()
def snapshot(c):
    people=[dict(r) for r in c.execute(select(customers)).mappings()]
    for p in people:
        p['balance']=balance(c,p['id'])
        p['credit_limit']=c.execute(select(profiles.c.credit_limit).where(profiles.c.customer_id==p['id'])).scalar()
    commitments=[dict(r) for r in c.execute(select(promises,customers.c.name).join(customers).order_by(promises.c.due)).mappings()]
    for q in commitments:q['overdue']=q['status']=='open' and q['due']<now()[:10]
    history=[dict(r) for r in c.execute(select(entries,customers.c.name).join(customers).order_by(entries.c.created.desc(),entries.c.id.desc())).mappings()]
    links={r.draft_id:r.original_id for r in c.execute(select(reversals).join(entries,reversals.c.draft_id==entries.c.id))}
    originals=set(links.values())
    for t in history:
        t['reversal_of']=links.get(t['id']);t['reversed']=t['id'] in originals
        t['can_reverse']=not t['reversal_of'] and not t['reversed'] and t['note']=='Confirmed transaction'
    today=[t for t in history if t['created'].startswith(now()[:10])]
    def totals(rows):
        return dict(credit=sum(t['amount'] if t['kind']=='credit' else -t['amount'] for t in rows if (t['kind']=='credit') != bool(t['reversal_of'])),collected=sum(t['amount'] if t['kind']=='repayment' else -t['amount'] for t in rows if (t['kind']=='repayment') != bool(t['reversal_of'])),count=len(rows))
    # Reversals are not cash collections or new credit; they adjust their original category.
    days=[]
    for offset in range(29,-1,-1):
        date=(datetime.now(IST)-timedelta(days=offset)).date().isoformat()
        days.append(dict(date=date,**totals([t for t in history if t['created'].startswith(date)])))
    ranked=sorted([p for p in people if p['balance']>0],key=lambda p:p['balance'],reverse=True)
    return dict(customers=people,history=history,outstanding=sum(p['balance'] for p in ranked),**totals(today),days=days[-7:],month=days,top=ranked[:3],pending_count=len(ranked),promises=commitments)
@app.get('/api/dashboard')
def dashboard():
    with engine.connect() as c:return snapshot(c)
@app.get('/api/config')
def config():return {'voice':'browser','parser':'local','db':'SQLite','external_keys_required':False,'enhanced_voice':False,'enhanced_intent':False,'version':'7.4','sandbox':workspace.get()}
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
class DraftIn(BaseModel):customer_id:str;kind:str;amount:StrictInt=Field(gt=0,le=100000000)
class Command(BaseModel):text:str=Field(min_length=1,max_length=500);language:str='hi-IN';context_id:str|None=None;use_ai:bool=True;purpose:str='command'
class Confirm(BaseModel):
    confirm:StrictBool
    accept_limit:StrictBool=False

def draft_view(c,d):
    name=c.execute(select(customers.c.name).where(customers.c.id==d['customer_id'])).scalar_one()
    b=balance(c,d['customer_id'])
    original=c.execute(select(reversal_requests.c.original_id).where(reversal_requests.c.draft_id==d['id'])).scalar()
    recent=(datetime.now(IST)-timedelta(minutes=2)).isoformat(timespec='seconds')
    similar=not original and bool(c.execute(select(entries.c.id).where(entries.c.customer_id==d['customer_id'],entries.c.kind==d['kind'],entries.c.amount==d['amount'],entries.c.created>=recent,entries.c.note=='Confirmed transaction').limit(1)).scalar())
    projected=b+(d['amount'] if d['kind']=='credit' else -d['amount'])
    limit=c.execute(select(profiles.c.credit_limit).where(profiles.c.customer_id==d['customer_id'])).scalar()
    return dict(d,name=name,balance=b,projected=projected,reversal_of=original,similar_recent=similar,credit_limit=limit,limit_exceeded=not original and d['kind']=='credit' and limit is not None and projected>limit)
@app.post('/api/drafts')
def make_draft(b:DraftIn):
    if b.kind not in ('credit','repayment'):raise HTTPException(400,'Invalid transaction type.')
    with engine.begin() as c:
        if not c.execute(select(customers.c.id).where(customers.c.id==b.customer_id)).scalar():raise HTTPException(404,'Customer not found.')
        if b.kind=='repayment' and b.amount>balance(c,b.customer_id):raise HTTPException(400,'Repayment exceeds the outstanding balance. Check the amount.')
        d=dict(id=uid(),customer_id=b.customer_id,kind=b.kind,amount=b.amount,created=now(),status='pending');c.execute(insert(drafts).values(**d));return draft_view(c,d)
@app.post('/api/drafts/{i}/confirm')
def confirm(i:str,b:Confirm):
    if not b.confirm:raise HTTPException(400,'Explicit confirmation required.')
    with engine.begin() as c:
        c.execute(sql_text('BEGIN IMMEDIATE'))
        # Atomic conditional update claims the draft; repeated requests cannot insert twice.
        d=c.execute(select(drafts).where(drafts.c.id==i)).mappings().first()
        if not d:raise HTTPException(404,'Draft not found.')
        if d['status']=='cancelled':raise HTTPException(409,'Draft cancelled.')
        if d['status']=='pending':
            if datetime.fromisoformat(d['created'])<datetime.now(IST)-timedelta(minutes=15):raise HTTPException(409,'Draft expired. Create a new one.')
            original=c.execute(select(reversal_requests.c.original_id).where(reversal_requests.c.draft_id==i)).scalar()
            if d['kind']=='repayment' and d['amount']>balance(c,d['customer_id']):raise HTTPException(409,'Balance changed or reversal would create a negative balance. Review the ledger.')
            if original and c.execute(select(reversals.c.original_id).where(reversals.c.original_id==original)).scalar():raise HTTPException(409,'Original entry already reversed.')
            view=draft_view(c,d)
            if view['limit_exceeded'] and not b.accept_limit:raise HTTPException(409,'Credit limit exceeded. Explicit additional approval is required.')
            claimed=c.execute(update(drafts).where(drafts.c.id==i,drafts.c.status=='pending').values(status='saved')).rowcount
            if claimed:
                c.execute(insert(entries).values(id=i,customer_id=d['customer_id'],kind=d['kind'],amount=d['amount'],created=now(),note='Reversal' if original else 'Confirmed transaction'))
                c.execute(insert(receipts).values(entry_id=i,before=view['balance'],after=view['projected']))
                if original:c.execute(insert(reversals).values(original_id=original,draft_id=i))
        existing=c.execute(select(entries.c.id).where(entries.c.id==i)).scalar()
        if not existing:raise HTTPException(409,'Draft is no longer available.')
        return {'status':'saved','id':i,'balance':balance(c,d['customer_id'])}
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
    200:'दो सौ|दोनशे',250:'dhai sau|ढाई सौ|अडीचशे',300:'तीनशे',350:'saadhe teen sau|sadhe teen sau|साढ़े तीन सौ|साढे तीन सौ|साडेतीनशे|साडे तीनशे',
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

def parse_amount(text, exact=False):
    s=norm(text).rstrip(' !?।').removesuffix('.')
    s=re.sub(r'(?<![\w.])([1-9])\s+(hundred|thousand|sau|hazaar|hazar|सौ|हजार|हज़ार)(?!\w)',lambda m:str(int(m[1])*(100 if m[2] in ('hundred','sau','सौ') else 1000)),s)
    # Reject a separated negative sign rather than reading a positive amount.
    if re.search(r'[-−]\s+\d',s):return None
    # Unsupported multipliers/decimal words cannot be silently ignored.
    if has(s,['lakh','lac','crore','million','billion','trillion','लाखों','करोड़ों','लाख','करोड़','करोड','लक्ष','कोटी','point','decimal','paise','पैसे का दशांश','पॉइंट']):return None
    if re.search(r'(?<!\w)(?:minus|negative|माइनस|ऋण|उणे|or|ya|किंवा|अथवा)(?!\w)',s):return None
    # Accept ordinary English compound tens and hundreds (e.g. two hundred fifty).
    # Match full adjacent number components, never silently discard a second amount.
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
    s=norm(b.text).strip(' !?।').removesuffix('.')
    s=re.sub(r'^(?:no|nahi|नहीं|नाही|नको)[,\s]+','',s)
    s=re.sub(r'\s+(?:kar do|कर दो|करा|make it|कर दीजिए|कर द्या)$','',s)
    s=re.sub(r'^(?:make it|change it to|correct it to|change amount to|amount is|it is|रकम|रक्कम)\s+','',s)
    # A correction must be an amount-only utterance, not a new transaction.
    s=re.sub(r'^(?:'+CURRENCY+r')\s*','',s).strip()
    s=re.sub(r'\s+'+CURRENCY+r'$','',s).strip()
    s=re.sub(r'^₹\s*','',s).strip()
    s=re.sub(r'\s+(?:only|please|बस|फक्त)$','',s).strip()
    if not re.fullmatch(r'[-+−]?\d[\d,]*(?:\.\d+)?',s):
        rest=PHRASE_RE.sub(' ',s)
        rest=WORD_RE.sub(' ',rest)
        if re.sub(r'\band\b|\s+','',rest):return {'amount':None}
    return {'amount':parse_amount(s,exact=True)}

def parse_local(text,people):
    s=re.sub(r'\s+', ' ', norm(text)); matches=[]; full=[]
    for p in people:
        if contains(s,norm(p['name'])) or any(' ' in a and contains(s,norm(a)) for a in p['aliases'].split('|')):full.append(p['id'])
        elif any(contains(s,norm(a)) or (a and any(contains(s,norm(a)+suffix) for suffix in ('ला','ने','च्या','चा','ची','चे','कडून','कडे'))) for a in p['aliases'].split('|')+[p['name'].split()[0]]):matches.append(p['id'])
    # A full name disambiguates customers sharing its first name, but not other named people.
    full_first={norm(p['name'].split()[0]) for p in people if p['id'] in full}
    ids=list(dict.fromkeys(full+[p['id'] for p in people if p['id'] in matches and norm(p['name'].split()[0]) not in full_first]))
    query=has(s,['kitna','kitne','kitni','कितना','कितने','कितनी','किती','how much','how many','show','balance','बाकी','बकाया','baaki','baki','pending','थकबाकी','summary','सारांश','outstanding','किती बाकी','owes','owe','due','remaining','still owe','how much is left','कितने पैसे','किती पैसे','शिल्लक','बाकी किती','total due','how much does','hisab batao','hisaab batao','hisab dikhao','हिसाब बताओ','हिशोब सांगा'])
    today=has(s,['aaj','आज','today'])
    credit=has(s,['udhaar','udhar','उधार','उधारी','credit','udhhar','उधाराचे','उधारीचे','खाते उधार','on credit','lent','put it on the tab','on the tab','on account','on his account','on her account','add to his account','add to her account','add to his bill','add to her bill','खाते में जोड़','खाते में लिख','उधारीत','उधारीवर','बाकी में जोड़','khate mein jod','khate mein likh','account mein jod','account mein likh','account me jod','account me likh','खाते में लिखो','खाते में डालो','khate me jod','khate me likh','baki mein jod','udhari','udhari pe','उधारी पर','gave credit','give credit','gave on credit','add credit','add udhaar','udhar pe','udhaar pe','khata mein jod','khata me likh','खाते में डाल','उधार दिया','उधार दे दिया','उधारी दिली','उधार दिले','उधार द्या','credit sale','credit entry','sold on credit','sold on account','उधार पर','उधार पे','खाते में चढ़ा','khate me chadha'])
    repay=has(s,['wapas','wapis','वापस','repay','repaid','repayment','paid','payment','परत','जमा','collected','returned','received','receive','भरले','भरलेत','भरली','दिले परत','चुकाए','चुकाया','वसूल','vasool','settled','gave me','gave back','paid back','cleared','paid me','paid us','gave us','received from','money received','deposit','deposited','cash received','paise diye','paise mil gaye','got paid','got payment','got money','got cash','receive payment','recieved','recieve','was paid','paisa wapas','paise wapas','paise lautaye','paise diye hain','paise bhar diye','payment mila','payment kiya','payment diya','पैसे वापस','पैसे लौटाए','पैसे भर दिए','भुगतान','भरे','जमा केले','पैसे मिळाले','पैसे परत','भरले आहेत','jama','चुकता','पैसे मिले','पैसे जमा','पैसे दिले','रक्कम भरली','chuka diye','chuka diya','chukaye','lautaye','lauta diye','लौटाए','चुका दिए','चुकता किया','वापस किये','परत केले','फेडले','वसूल झाले','got back','got from','cash in','payment received'])
    if re.search(r'\b(?:got|received|receive|collected|collect)\s+(?:[₹\w,.]+\s+){1,12}from\b',s):repay=True
    incremental=bool(re.search(r'\b(?:owes me another|owes us another|owes another|add another)\b',s))
    if incremental and ids and parse_amount(s):credit=True
    if incremental and not has(s,['how much','how many','show']):query=False
    if has(s,['kitna lena hai','kitna paisa lena hai','kitna dena hai','कितना लेना है','कितने लेने हैं','किती येणे आहे','pura hisab','poora hisab','पूरा हिसाब','संपूर्ण हिशोब']):query=True
    if has(s,['खाते में','khate mein','khate me','account mein','account me']) and has(s,['जोड़','जोड़','लिख','जोड़ दो','लिख दो','jod do','likh do']):credit=True
    if any(suffix in s for suffix in ('कडून','kadun')) and has(s,['मिळाले','मिळाली','मिळाला','milale']):repay=True
    # Subject-marked Hindi repayments: 'Ramesh ne 500 rupaye diye'.
    if not credit and ids and re.search(r'(?:\bne\b|(?<!\w)ने(?!\w))',s) and has(s,['diye','diya','दिए','दिये','दिया']) and parse_amount(s):repay=True
    if (query and not ((credit or repay) and parse_amount(s) and not has(s,['kitna','kitne','kitni','कितना','कितने','कितनी','किती','how much','how many','show','owes','owe']))) or (today and not ids and not parse_amount(s)):
        return {'intent':'today' if today and not ids else 'pending' if not ids and has(s,['pending','बकाया','थकबाकी','outstanding','owes','owe']) else 'balance','ids':ids,'amount':None}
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

@app.post('/api/interpret')
def interpret(b:Command):
    with engine.connect() as c:
        people=[dict(r) for r in c.execute(select(customers)).mappings()];stats=snapshot(c)
    result=parse_local(b.text,people);source='Local parser'
    ids=result['ids'];intent=result['intent'];amount=result['amount']
    # Avoid interpreting negated, hypothetical or multiple-action utterances as a write.
    unsafe=has(norm(b.text),['do not',"don't",'not now','never','not','no credit','no payment','mat','मत','नको','नहीं जोड़','नहीं लिख','if','agar','अगर','जर','and then','और फिर','आणि मग','will pay','will repay','will receive','will give','going to pay','dega','degi','देगा','देगी','देणार','promise','वादा','वचन','maybe','perhaps','shayad','शायद','कदाचित','nahi','nahin','नहीं','नही','नाही','tomorrow','उद्या','next week','next month','अगले हफ्ते','अगले महीने','then paid','then received'])
    if unsafe and b.purpose=='promise':
        return dict(source=source,intent='unknown',amount=amount,candidates=[p for p in stats['customers'] if p['id'] in ids],suggested=False,contextual=False,status='clarify',reason='promise')
    if unsafe:
        return dict(source=source,intent='unknown',amount=None,candidates=[],suggested=False,contextual=False,status='clarify',reason='unsafe')
    # Explicit pronoun-only follow-ups; never substitute context for an unknown name.
    contextual=False
    followup=re.fullmatch(r"(?:usne|उसने|त्याने|तिने|he|she|they)\s+.+",norm(b.text))
    if not unsafe and not ids and b.context_id and followup and intent in ('credit','repayment','balance') and not suggested_customers(b.text,people):
        # Restrict local context to known pronoun + amount/action patterns, no other name.
        if re.fullmatch(r"(?:usne|उसने|त्याने|तिने|he|she|they)\s+(?:(?:abhi|अभी|also|just|आता)\s+)?(?:paid\s+|repaid\s+|gave back\s+)?₹?\s*\d[\d,.]*\s*(?:(?:aur|और|more|rupaye|rupees|रुपये|भी|bhi)\s+)*(?:(?:wapas|wapis|वापस|परत)\s+)?(?:(?:bhi|भी)\s+)?(?:diye|दिए|दिये|दिले|paid|भरले|जमा किए|wapas diye|वापस दिए)?[.!?।]*",norm(b.text)) and intent=='repayment':
            ids=[b.context_id];contextual=True
    found=[p for p in stats['customers'] if p['id'] in ids]
    suggestions=[] if found else [p for p in stats['customers'] if p['id'] in suggested_customers(b.text,people)]
    base=dict(source=source,intent=intent,amount=amount,candidates=found or suggestions,suggested=not found and bool(suggestions),contextual=contextual)
    if intent=='today':return dict(base,status='answer',stats=stats)
    if intent=='pending':return dict(base,status='answer',stats=stats)
    if intent=='balance' and len(found)==1:return dict(base,status='answer',customer=found[0])
    if intent=='balance':return dict(base,status='clarify',reason='customer')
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
BACKUP_TABLES=(customers,entries,drafts,reversal_requests,reversals,profiles,promises,receipts)
@app.get('/api/backup')
def backup():
    with engine.connect() as c:
        c.execute(sql_text('BEGIN'))
        tables={t.name:[dict(r) for r in c.execute(select(t)).mappings()] for t in BACKUP_TABLES}
    saved={d['id'] for d in tables[drafts.name] if d['status']=='saved'}
    tables[drafts.name]=[d for d in tables[drafts.name] if d['id'] in saved]
    tables[reversal_requests.name]=[r for r in tables[reversal_requests.name] if r['draft_id'] in saved]
    payload=json.dumps({'format':'hisabbol-6','created':now(),'tables':tables},ensure_ascii=False)
    return Response(payload,media_type='application/json',headers={'Content-Disposition':'attachment; filename="hisabbol-backup.json"','Cache-Control':'no-store'})
class RestoreIn(BaseModel):
    backup:dict
    confirm:StrictBool

def validate_backup(b):
    def require(ok):
        if not ok:raise HTTPException(400,'Invalid or inconsistent HisabBol backup. Nothing was changed.')
    require(b.get('format')=='hisabbol-6' and isinstance(b.get('tables'),dict))
    rows=b['tables'];require(set(rows)=={t.name for t in BACKUP_TABLES})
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
    C,E,D,Q,R,P,M,B=[maps[t.name] for t in BACKUP_TABLES]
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
    return rows
@app.post('/api/restore')
def restore(b:RestoreIn):
    if not b.confirm:raise HTTPException(400,'Explicit restore confirmation required.')
    rows=validate_backup(b.backup)
    with engine.begin() as c:
        c.execute(sql_text('BEGIN IMMEDIATE'))
        for t in reversed(BACKUP_TABLES):c.execute(delete(t))
        for t in BACKUP_TABLES:
            if rows[t.name]:c.execute(insert(t),rows[t.name])
    return {'status':'restored'}

@app.get('/api/evaluation')
def evaluation():
    with engine.connect() as c:
        stats=snapshot(c)
        integrity=c.execute(sql_text('PRAGMA integrity_check')).scalar()
        saved=c.execute(select(func.count()).select_from(drafts).where(drafts.c.status=='saved')).scalar()
        pending=c.execute(select(func.count()).select_from(drafts).where(drafts.c.status=='pending')).scalar()
        links=c.execute(select(func.count()).select_from(reversals)).scalar()
    return {'integrity':integrity,'saved_drafts':saved,'pending_drafts':pending,'reversals':links,'customers':len(stats['customers']),'entries':len(stats['history']),'key_free':True}

@app.post('/api/reset-sandbox')
def reset_sandbox(b:Confirm):
    if not workspace.get():raise HTTPException(403,'Only the isolated demo workspace can be reset.')
    if not b.confirm:raise HTTPException(400,'Explicit reset confirmation required.')
    with engine.begin() as c:
        c.execute(sql_text('BEGIN IMMEDIATE'))
        for t in reversed(BACKUP_TABLES):c.execute(delete(t))
        seed(c)
    return {'status':'reset'}

@app.get('/api/closing')
def closing(day:str|None=None):
    today=datetime.now(IST).date()
    try: target=date.fromisoformat(day) if day else today
    except ValueError:raise HTTPException(400,'Invalid report date.')
    if target>today:raise HTTPException(400,'Report date cannot be in the future.')
    with engine.connect() as c:stats=snapshot(c)
    rows=[t for t in stats['history'] if t['created'][:10]==target.isoformat()]
    credit=sum(t['amount'] if t['kind']=='credit' else -t['amount'] for t in rows if (t['kind']=='credit')!=bool(t['reversal_of']))
    collected=sum(t['amount'] if t['kind']=='repayment' else -t['amount'] for t in rows if (t['kind']=='repayment')!=bool(t['reversal_of']))
    delta=lambda t:t['amount'] if t['kind']=='credit' else -t['amount']
    outstanding=sum(delta(t) for t in stats['history'] if t['created'][:10]<=target.isoformat())
    return dict(date=target.isoformat(),credit=credit,collected=collected,count=len(rows),outstanding=outstanding,opening=outstanding-credit+collected,customers=len({t['customer_id'] for t in rows}),reversals=sum(bool(t['reversal_of']) for t in rows),workspace='sandbox' if workspace.get() else 'main')

@app.get('/api/care')
def care():
    with engine.connect() as c:s=snapshot(c)
    today=now()[:10]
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
    cutoff=(datetime.now(IST).date()-timedelta(days=30)).isoformat()
    # Report only accounts whose FIFO allocation reconciles to their actual ledger.
    aged=[dict(id=p['id'],name=p['name'],amount=sum(a for d,a in queues[p['id']] if d<cutoff)) for p in s['customers'] if sum(a for d,a in queues[p['id']])==p['balance']]
    return dict(today=[p for p in upcoming if p['due']==today],missed=[p for p in upcoming if p['due']<today],upcoming=[p for p in upcoming if p['due']>today],limits=limits,aged=[p for p in aged if p['amount']>0],this_week=sum(x['collected'] for x in s['month'][-7:]),last_week=sum(x['collected'] for x in s['month'][-14:-7]))

app.mount('/',StaticFiles(directory=ROOT/'static',html=True),name='web')
