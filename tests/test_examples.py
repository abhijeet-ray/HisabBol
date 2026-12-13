import json
from pathlib import Path
from uuid import uuid4
from unittest import TestCase
from test_ledger import TestClient, app

class ExampleLibraryTests(TestCase):
    def test_curated_parser_examples(self):
        items=json.loads((Path(__file__).resolve().parents[1]/'static/examples.js').read_text(encoding='utf-8').split('const exampleItems=',1)[1].split(';\nconst exampleCategories',1)[0])
        self.assertEqual(len(items),12)
        with TestClient(app) as c:
            self.assertEqual(c.get('/examples.js').status_code,200)
            for category,label,command,description,expected in items:
                if expected is None: continue
                r=c.post('/sandbox/api/interpret',json={'text':command}).json()
                self.assertEqual([r['status'],r['intent'],r['amount']],expected,command)
    def test_receive_imperative_requires_confirmation(self):
        with TestClient(app) as c:
            c.post('/sandbox/api/reset-sandbox',json={'confirm':True}).raise_for_status()
            before=c.get('/sandbox/api/dashboard').json()['outstanding']
            r=c.post('/sandbox/api/interpret',json={'text':'receive Rs 750 from Ramesh Sharma'}).json()
            self.assertEqual((r['status'],r['intent'],r['amount'],r['customer']['id']),('ready','repayment',75000,'ramesh'))
            d=c.post('/sandbox/api/drafts',json={'customer_id':'ramesh','kind':r['intent'],'amount':r['amount'],'operation_id':uuid4().hex}).json()
            self.assertEqual(c.get('/sandbox/api/dashboard').json()['outstanding'],before)
            self.assertEqual(c.post('/sandbox/api/drafts/'+d['id']+'/confirm',json={'confirm':False,'reviewed_kind':d['kind'],'review_revision':d['review_revision']}).status_code,400)
            for _ in range(2):c.post('/sandbox/api/drafts/'+d['id']+'/confirm',json={'confirm':True,'reviewed_kind':d['kind'],'review_revision':d['review_revision']}).raise_for_status()
            self.assertEqual(c.get('/sandbox/api/dashboard').json()['outstanding'],before-75000)
            c.post('/sandbox/api/reset-sandbox',json={'confirm':True}).raise_for_status()
