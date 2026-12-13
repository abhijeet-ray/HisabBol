"""Read-only business advisor and deterministic purchase planning."""
from datetime import datetime, timedelta
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest import TestCase
from unittest.mock import patch
from uuid import uuid4

from test_ledger import app, TestClient
import app as ledger
from advisor import purchase_plan


class AdvisorTests(TestCase):
    def setUp(self):
        directory=self.enterContext(TemporaryDirectory())
        engine=ledger.db_engine(Path(directory)/'advisor.db')
        self.addCleanup(engine.dispose)
        self.engine=engine
        self.enterContext(patch('app.demo_engine',engine))
        self.client=self.enterContext(TestClient(app))

    def post(self,route,payload):
        return self.client.post('/sandbox/api/'+route,json=payload).raise_for_status().json()

    def advise(self,text):
        return self.post('advisor',{'text':text})

    def tables(self):
        with self.engine.connect() as c:
            return {table.name:c.execute(ledger.select(table)).all() for table in ledger.m.sorted_tables}

    def test_budget_prioritizes_stockouts_and_never_overspends(self):
        commands=('What should I restock with a budget of 500 rupees?',
                  'Mere paas 500 rupaye hain, kya stock mangwau?',
                  'मेरे पास 500 रुपये हैं, क्या स्टॉक मंगवाऊँ?',
                  'माझ्याकडे 500 रुपये आहेत, कोणता माल मागवू?')
        for text in commands:
            with self.subTest(text=text):
                plan=self.advise(text)['plan']
                self.assertEqual(plan['items'],[{'name':'Oil bottle','quantity':4,'cost':47600}])
                self.assertEqual((plan['remaining'],plan['estimated_cost']),(2400,47600))
                self.assertEqual([r['name'] for r in plan['unmet']],['Rice bag','Tea pack'])
        for budget in (0,1,52,119,300,500,1000):
            with self.subTest(budget=budget):
                plan=self.advise(f'What should I restock with a budget of {budget} rupees?')['plan']
                self.assertLessEqual(plan['estimated_cost'],budget*100)
                self.assertEqual(plan['remaining']+plan['estimated_cost'],budget*100)
                if budget<53:self.assertEqual(plan['items'],[])
        self.assertEqual(self.advise('Kitne paise lagenge stock mangwane mein?')['plan']['estimated_cost'],72000)

    def test_missing_prices_remain_unmet(self):
        inputs=[{'id':'x','name':'Unknown','stock':0,'minimum':3,'cost':None},
                {'id':'y','name':'Known','stock':1,'minimum':2,'cost':110}]
        self.assertEqual(purchase_plan(inputs,500),{
            'budget':500,'remaining':390,'estimated_cost':110,
            'items':[{'name':'Known','quantity':1,'cost':110}],
            'unmet':[{'name':'Unknown','quantity':3,'reason':'missing_cost'}]})
        with self.engine.begin() as c:
            c.execute(ledger.update(ledger.products).where(ledger.products.c.id=='oil').values(cost=0))
        report=self.advise('Kitne paise lagenge stock mangwane mein?')
        self.assertIn({'name':'Oil bottle','quantity':4,'reason':'missing_cost'},report['plan']['unmet'])
        self.assertEqual(report['plan']['estimated_cost'],24400)

    def test_priority_and_simulations_leave_review_and_all_tables_unchanged(self):
        past=(datetime.now(ledger.IST).date()-timedelta(days=1)).isoformat()
        with self.engine.begin() as c:
            c.execute(ledger.insert(ledger.promises).values(id=uuid4().hex,customer_id='ramesh',
                       amount=70000,due=past,status='open'))
        draft=self.post('sales/draft',{'text':'Ramesh ko 5 biscuit packet udhaar diye','operation_id':uuid4().hex})
        before=self.tables()
        guide=self.advise('HisabRecover')
        self.assertEqual(guide['candidates'][0],{'name':'Ramesh Sharma','amount':70000,
                         'reason':'overdue','outstanding':125000})
        funding=self.advise('How would collecting 500 rupees help restock?')
        self.assertEqual(funding['plan']['budget'],50000)
        balance=self.advise('Agar Ramesh 500 rupaye de toh?')
        self.assertTrue(balance['simulation'])
        self.assertEqual((balance['balance'],balance['projected_balance']),(125000,75000))
        self.assertEqual(self.advise('अगर रमेश 500 रुपये दे तो')['projected_balance'],75000)
        self.assertEqual(self.advise('जर रमेश 500 रुपये दिले तर')['projected_balance'],75000)
        self.assertIsNone(self.advise('Agar Ramesh 5000 rupaye de toh?')['projected_balance'])
        self.assertEqual(self.advise('Agar Amit 500 rupaye de toh?')['kind'],'customer_needed')
        sale=self.advise('What if I sell five more biscuit packets?')
        self.assertEqual((sale['stock'],sale['projected_stock'],sale['sale_value']),(24,19,7500))
        self.assertIsNone(self.advise('What if I sell 30 more biscuit packets?')['projected_stock'])
        self.assertTrue(self.advise('What if my restocking budget is 1000 rupees?')['simulation'])
        self.assertEqual(self.post('interpret',{'text':'What if I sell five more biscuit packets?'})['reason'],'unsafe')
        self.assertIsNone(self.post('amount',{'text':'If Ramesh pays 500 rupees'})['amount'])
        self.assertEqual(self.tables(),before)
        result=self.post('drafts/'+draft['id']+'/confirm',{'confirm':True,'reviewed_kind':'credit',
                          'review_revision':draft['review_revision']})
        self.assertEqual(result['status'],'saved')
