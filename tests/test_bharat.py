import os
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest import TestCase
from unittest.mock import patch
from fastapi.testclient import TestClient
# Use original test fixture; tests mutate only a newly created customer.
from test_ledger import app

class BharatTests(TestCase):
    def test_context(self):
        with TestClient(app) as c:
            def interpret(text,context='ramesh'):
                return c.post('/api/interpret',json={'text':text,'context_id':context,'use_ai':False}).json()
            r=interpret('Usne abhi 200 wapas bhi diye')
            self.assertEqual((r['status'],r['customer']['id'],r['amount'],r['contextual']),('ready','ramesh',20000,True))
            self.assertEqual(interpret('Usne abhi 200 wapas bhi diye',None)['status'],'clarify')
            self.assertEqual(interpret('Usne Amit ne 200 wapas diye')['status'],'clarify')
            self.assertEqual(interpret('Usne Mohan 200 wapas diye')['status'],'clarify')
            self.assertEqual(interpret('Sita paid 200')['customer']['id'],'sita')
    def test_reversal_and_reports(self):
        with TestClient(app) as c:
            def post(path,payload={},code=200):
                r=c.post('/api/'+path,json=payload);self.assertEqual(r.status_code,code,r.text);return r.json()
            def stats():return c.get('/api/dashboard').json()
            p=post('customers',{'name':'Audit Test Account'})['id'];initial=stats()
            d=post('drafts',{'customer_id':p,'kind':'credit','amount':65000})
            self.assertEqual(stats()['outstanding'],initial['outstanding'])
            post('drafts/'+d['id']+'/confirm',{'confirm':True})
            self.assertEqual(stats()['credit'],initial['credit']+65000)
            post('drafts',{'customer_id':p,'kind':'repayment','amount':65001},400)
            r=post('reverse/'+d['id']);second=post('reverse/'+d['id'])
            self.assertEqual(stats()['outstanding'],initial['outstanding']+65000)
            post('drafts/'+r['id']+'/confirm',{'confirm':False},400)
            for _ in range(2):self.assertEqual(post('drafts/'+r['id']+'/confirm',{'confirm':True})['balance'],0)
            post('drafts/'+second['id']+'/confirm',{'confirm':True},409)
            post('reverse/'+d['id'],{},409)
            after=stats();self.assertEqual(after['outstanding'],initial['outstanding']);self.assertEqual(after['credit'],initial['credit']);self.assertEqual(after['collected'],initial['collected'])
            self.assertEqual(next(t for t in after['history'] if t['id']==r['id'])['reversal_of'],d['id'])
            self.assertTrue(next(t for t in after['history'] if t['id']==d['id'])['reversed'])
            self.assertEqual(len(after['days']),7)
            self.assertEqual(len(after['month']),30)
