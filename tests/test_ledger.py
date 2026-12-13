import atexit
import os
from pathlib import Path
from tempfile import TemporaryDirectory
from fastapi.testclient import TestClient as FastAPITestClient
import unittest
from uuid import uuid4
from secrets import token_urlsafe

folder=TemporaryDirectory()
os.environ['HISABBOL_DB_PATH']=str(Path(folder.name)/'test.db')
os.environ['HISABBOL_DEMO_MODE']='local'
TEST_ADMIN_TOKEN=token_urlsafe(32)
os.environ['HISABBOL_ADMIN_TOKEN']=TEST_ADMIN_TOKEN
from app import app, demo_engine, main_engine


class TestClient(FastAPITestClient):
    def __init__(self, app):
        super().__init__(app,headers={'Authorization':'Bearer '+TEST_ADMIN_TOKEN})


@atexit.register
def close_test_databases():
    # All test modules share this fixture. Windows requires pooled handles
    # to close before the temporary directory can unlink either database.
    demo_engine.dispose()
    main_engine.dispose()
    folder.cleanup()

class LedgerTests(unittest.TestCase):
    def test_voice_vocabulary(self):
        with TestClient(app) as c:
            for text,amount in [('Ramesh ko five hundred credit',50000),('रमेश को दो सौ रुपये उधार दो',20000),('रमेशला साडेतीनशे रुपये उधारी द्या',35000),('Sita paid two hundred and fifty rupees',25000),('Ramesh ko twenty three rupees credit',2300),('Ramesh ko one thousand two hundred credit',120000)]:
                r=c.post('/api/interpret',json={'text':text}).json();self.assertEqual((r['status'],r['amount']),('ready',amount),text)
            for text,amount in [('Nahi, saadhe teen sau kar do',35000),('नहीं, ढाई सौ कर दो',25000),('two hundred and fifty rupees',25000),('make it 450',45000),('Sita paid 500',None),('300 or 500',None)]:
                self.assertEqual(c.post('/api/amount',json={'text':text}).json()['amount'],amount,text)
            for text in ['Ramesh ko 50 or twenty credit','Ramesh ko negative 300 credit','Ramesh ko 300 ya 500 udhaar']:
                self.assertIsNone(c.post('/api/interpret',json={'text':text}).json()['amount'],text)

    def test_voice_pro(self):
        from unittest.mock import patch
        with TestClient(app) as c:
            def run(t):return c.post('/api/interpret',json={'text':t}).json()
            for text,kind,amount in [('Ramesh put 450 on the tab','credit',45000),('Sita gave me 250 rupees','repayment',25000)]:
                r=run(text);self.assertEqual((r['status'],r['intent'],r['amount']),('ready',kind,amount))
            r=run('Rames ko 300 udhaar do');self.assertEqual(r['status'],'clarify');self.assertTrue(r['suggested']);self.assertEqual(r['candidates'][0]['id'],'ramesh')
            self.assertEqual(run('Ramesh Sharma and Sita paid 300')['status'],'clarify')
            self.assertEqual(run('Amit Patel paid 300')['customer']['id'],'amitp')
            self.assertIsNone(run('Ramesh ko 1 lakh credit')['amount'])
            self.assertEqual(run('Ramesh ko 300 udhaar mat do')['status'],'clarify')
            self.assertFalse(c.get('/api/config').json()['enhanced_voice'])
            self.assertEqual(c.post('/api/transcribe').status_code,405)
    def test_workflows(self):
        with TestClient(app) as c:
            def post(path,body):
                if path=='drafts':body={**body,'operation_id':uuid4().hex}
                r=c.post('/api/'+path,json=body);self.assertEqual(r.status_code,200,r.text);return r.json()
            def interpret(text):return post('interpret',{'text':text})
            self.assertEqual(c.get('/').status_code,200)
            self.assertEqual(c.get('/api/health').json(),{'status':'ok'})
            self.assertFalse(c.get('/api/config').json()['external_keys_required'])
            for text,intent,amount in [('Ramesh ko 300 rupaye udhaar likh do','credit',30000),('Sita ne 500 rupaye wapas diye','repayment',50000),('रमेश को ३०० रुपये उधार लिख दो','credit',30000),('Ramesh ko saadhe teen sau udhaar likh do','credit',35000),('Sita ne 500 रुपये परत दिले','repayment',50000)]:
                r=interpret(text);self.assertEqual((r['status'],r['intent'],r['amount']),('ready',intent,amount))
            r=interpret('Amit ne 500 rupaye wapas diye');self.assertEqual(r['status'],'clarify');self.assertEqual(len(r['candidates']),2)
            self.assertEqual(interpret('Ramesh ko udhaar likh do')['reason'],'amount')
            for text in ['Ramesh ko 300 ya 500 udhaar likh do','Ramesh ko -300 udhaar likh do','Ramesh ko 12.345 udhaar likh do','Ramesh ko 300 ya five hundred credit','Ramesh ko 3,00 credit']:
                self.assertEqual(interpret(text)['reason'],'amount',text)
            self.assertEqual(interpret('Ramesh ko 12.50 credit')['amount'],1250)
            self.assertEqual(interpret('Ramesh ka kitna baaki hai?')['customer']['balance'],125000)
            self.assertEqual(interpret('आज किती उधारी दिली')['intent'],'today')
            self.assertEqual(interpret('Show my pending payments')['intent'],'pending')
            initial=c.get('/api/dashboard').json()
            d=post('drafts',{'customer_id':'ramesh','kind':'credit','amount':30000})
            self.assertEqual(c.get('/api/dashboard').json()['outstanding'],initial['outstanding'])
            self.assertEqual(c.post('/api/drafts/'+d['id']+'/confirm',json={'confirm':False,'reviewed_kind':d['kind'],'review_revision':d['review_revision']}).status_code,400)
            approval={'confirm':True,'reviewed_kind':'credit','review_revision':d['review_revision']}
            for _ in range(2):self.assertEqual(post('drafts/'+d['id']+'/confirm',approval)['balance'],155000)
            self.assertEqual(c.get('/api/dashboard').json()['outstanding'],initial['outstanding']+30000)
            d=post('drafts',{'customer_id':'sita','kind':'repayment','amount':50000});post('drafts/'+d['id']+'/cancel',{})
            self.assertEqual(c.post('/api/drafts/'+d['id']+'/confirm',json={'confirm':True,'reviewed_kind':d['kind'],'review_revision':d['review_revision']}).status_code,409)
            d=post('drafts',{'customer_id':'sita','kind':'repayment','amount':50000});self.assertEqual(post('drafts/'+d['id']+'/confirm',{'confirm':True,'reviewed_kind':'repayment','review_revision':d['review_revision']})['balance'],35000)
            self.assertEqual(c.post('/api/drafts',json={'customer_id':'sita','kind':'credit','amount':-1}).status_code,422)
        with TestClient(app) as c:self.assertEqual(c.get('/api/dashboard').json()['count'],initial['count']+2)
if __name__=='__main__':unittest.main()
