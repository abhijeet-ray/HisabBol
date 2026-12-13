from unittest import TestCase
from test_ledger import TestClient, app
from datetime import datetime,timedelta,timezone
from uuid import uuid4
import copy

class SmartTests(TestCase):
    def test_smart_profile_limit_receipt_and_promise(self):
        with TestClient(app) as c:
            def post(path,b,code=200):
                if path=='drafts':b={**b,'operation_id':uuid4().hex}
                r=c.post('/api/'+path,json=b);self.assertEqual(r.status_code,code,r.text);return r.json()
            i=post('customers',{'name':'Smart Test Customer'})['id']
            post(f'customers/{i}/profile',{'aliases':'Smart bhai, स्मार्ट भाई','credit_limit':20000})
            d=post('interpret',{'text':'Smart bhai ko 300 udhaar do'});self.assertEqual(d['customer']['id'],i)
            d=post('drafts',{'customer_id':i,'kind':'credit','amount':30000});self.assertTrue(d['limit_exceeded'])
            approval={'confirm':True,'reviewed_kind':d['kind'],'review_revision':d['review_revision']}
            post('drafts/'+d['id']+'/confirm',approval,409)
            self.assertFalse(any(t['id']==d['id'] for t in c.get('/api/dashboard').json()['history']))
            post('drafts/'+d['id']+'/confirm',{**approval,'accept_limit':True})
            post('drafts/'+d['id']+'/confirm',approval)
            r=c.get('/api/receipts/'+d['id']).json();self.assertEqual((r['before'],r['after']),(0,30000))
            p={'customer_id':i,'amount':10000,'due':(datetime.now(timezone.utc)+timedelta(days=1)).date().isoformat(),'confirm':True}
            before=c.get('/api/dashboard').json()['outstanding'];q=post('promises',p);self.assertEqual(q['id'],post('promises',p)['id']);self.assertEqual(before,c.get('/api/dashboard').json()['outstanding'])
            post('promises/'+q['id']+'/close',{'confirm':True,'status':'fulfilled'});self.assertEqual(before,c.get('/api/dashboard').json()['outstanding'])
            self.assertEqual(c.get('/api/evaluation').json()['integrity'],'ok')
    def test_backup_validation_and_restore(self):
        with TestClient(app) as c:
            original=c.get('/api/backup').json();bad=copy.deepcopy(original);bad['tables']['hb_entries'][0]['amount']=-9
            before=c.get('/api/dashboard').json()['outstanding']
            self.assertEqual(c.post('/api/restore',json={'backup':bad,'confirm':True}).status_code,400)
            self.assertEqual(c.post('/api/restore',json={'backup':original,'confirm':False}).status_code,400)
            self.assertEqual(c.post('/api/customers',json={'name':'Restore Temporary Customer'}).status_code,200)
            self.assertEqual(c.post('/api/restore',json={'backup':original,'confirm':True}).status_code,200)
            self.assertEqual(c.get('/api/dashboard').json()['outstanding'],before)
            self.assertEqual(c.get('/api/backup').json()['tables'],original['tables'])
            self.assertEqual(original['format'],'hisabbol-7')
            pending=c.post('/api/drafts',json={
                'customer_id':'ramesh','kind':'credit','amount':100,'operation_id':uuid4().hex
            }).raise_for_status().json()
            legacy=copy.deepcopy(original)
            legacy['format']='hisabbol-6'
            del legacy['tables']['hb_draft_operations']
            legacy['tables']['hb_drafts'].append({key:pending[key] for key in
                ('id','customer_id','kind','amount','created','status')})
            self.assertEqual(c.post('/api/restore',json={'backup':legacy,'confirm':True}).status_code,400)
            legacy['tables']['hb_drafts'].pop()
            c.post('/api/restore',json={'backup':legacy,'confirm':True}).raise_for_status()
            approval={'confirm':True,'reviewed_kind':pending['kind'],
                      'review_revision':pending['review_revision']}
            self.assertEqual(c.post('/api/drafts/'+pending['id']+'/confirm',json=approval).status_code,404)
            self.assertEqual(c.get('/api/backup').json()['tables']['hb_draft_operations'],[])
    def test_safety_and_guided_inputs(self):
        with TestClient(app) as c:
            def run(t):return c.post('/api/interpret',json={'text':t}).json()
            self.assertEqual(run('Udhaar likh do')['reason'],'customer')
            self.assertEqual(run('Ramesh')['candidates'][0]['id'],'ramesh')
            self.assertEqual(c.post('/api/amount',json={'text':'350'}).json()['amount'],35000)
            self.assertEqual(run('Ramesh ko 300 udhaar mat do')['reason'],'unsafe')
            self.assertEqual(run('Ramesh ko 3 hundred credit')['amount'],30000)
