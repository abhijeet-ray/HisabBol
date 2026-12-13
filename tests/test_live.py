from unittest import TestCase
from uuid import uuid4
from test_ledger import TestClient, app

class LiveTests(TestCase):
    def test_sandbox_isolation_and_reset(self):
        with TestClient(app) as c:
            main=c.get('/api/dashboard').json()['outstanding']
            self.assertTrue(c.get('/sandbox/api/config').json()['sandbox'])
            self.assertFalse(c.get('/api/config').json()['sandbox'])
            self.assertEqual(c.get('/sandbox/').status_code,200)
            self.assertEqual(c.post('/api/reset-sandbox',json={'confirm':True}).status_code,403)
            self.assertEqual(c.post('/sandbox/api/reset-sandbox',json={'confirm':False}).status_code,400)
            c.post('/sandbox/api/reset-sandbox',json={'confirm':True}).raise_for_status()
            initial=c.get('/sandbox/api/dashboard').json()['outstanding']
            d=c.post('/sandbox/api/drafts',json={'customer_id':'ramesh','kind':'credit','amount':32100,'operation_id':uuid4().hex}).json()
            self.assertEqual(c.get('/sandbox/api/dashboard').json()['outstanding'],initial)
            self.assertEqual(c.post('/api/drafts/'+d['id']+'/confirm',json={'confirm':True,'reviewed_kind':d['kind'],'review_revision':d['review_revision']}).status_code,404)
            for _ in range(2):c.post('/sandbox/api/drafts/'+d['id']+'/confirm',json={'confirm':True,'reviewed_kind':d['kind'],'review_revision':d['review_revision']}).raise_for_status()
            self.assertEqual(c.get('/sandbox/api/dashboard').json()['outstanding'],initial+32100)
            self.assertEqual(c.get('/api/dashboard').json()['outstanding'],main)
            c.post('/sandbox/api/reset-sandbox',json={'confirm':True}).raise_for_status()
            self.assertEqual(c.get('/sandbox/api/dashboard').json()['outstanding'],initial)
            self.assertEqual(c.get('/api/dashboard').json()['outstanding'],main)
    def test_closing_and_care(self):
        with TestClient(app) as c:
            s=c.get('/api/dashboard').json();r=c.get('/api/closing').json()
            self.assertEqual((r['credit'],r['collected'],r['outstanding']),(s['credit'],s['collected'],s['outstanding']))
            self.assertEqual(r['opening']+r['credit']-r['collected'],r['outstanding'])
            self.assertEqual(c.get('/api/closing?day=invalid').status_code,400)
            self.assertEqual(c.get('/api/closing?day=2999-01-01').status_code,400)
            c.post('/sandbox/api/reset-sandbox',json={'confirm':True}).raise_for_status()
            c.post('/sandbox/api/customers/ramesh/profile',json={'aliases':'Ramu','credit_limit':150000}).raise_for_status()
            c.post('/sandbox/api/promises',json={'customer_id':'ramesh','amount':50000,'due':r['date'],'confirm':True}).raise_for_status()
            x=c.get('/sandbox/api/care').json()
            self.assertTrue(any(p['id']=='ramesh' for p in x['limits']))
            self.assertEqual(x['today'][0]['amount'],50000)
            self.assertEqual(c.get('/sandbox/api/closing').json()['workspace'],'sandbox')
