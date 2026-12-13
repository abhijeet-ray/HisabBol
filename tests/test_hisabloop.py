"""HisabLoop uses a separate fictional ledger for each transactional test."""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest import TestCase
from unittest.mock import patch
from uuid import uuid4

from sqlalchemy.exc import IntegrityError

from test_ledger import app, TestClient
import app as ledger


class HisabLoopTests(TestCase):
    def setUp(self):
        directory=self.enterContext(TemporaryDirectory())
        engine=ledger.db_engine(Path(directory)/'loop.db')
        self.addCleanup(engine.dispose)
        self.engine=engine
        self.enterContext(patch('app.demo_engine',engine))
        self.client=self.enterContext(TestClient(app))

    def request(self,path,body=None):
        url='/sandbox/api/'+path
        return self.client.get(url) if body is None else self.client.post(url,json=body)

    def sale(self,quantity=5,customer='Ramesh',operation=None):
        return self.request('sales/draft',{'text':f'{customer} ko {quantity} biscuit packet udhaar diye',
                                         'operation_id':operation or uuid4().hex})

    def approval(self,d):
        return self.request('drafts/'+d['id']+'/confirm',
                            {'confirm':True,'reviewed_kind':'credit','review_revision':d['review_revision']})

    def state(self):
        dashboard=self.request('dashboard').raise_for_status().json()
        product=next(p for p in dashboard['inventory'] if p['id']=='biscuit')
        customer=next(p for p in dashboard['customers'] if p['id']=='ramesh')
        return product['stock'],customer['balance'],len(dashboard['history'])

    def test_sale_preview_replay_and_reporting(self):
        before=self.state()
        command='Ramesh ko 5 biscuit packet udhaar diye'
        self.assertEqual(self.request('interpret',{'text':command}).json()['status'],'sale')
        operation=uuid4().hex
        draft=self.sale(operation=operation).raise_for_status().json()
        self.assertEqual(self.sale(operation=operation).json()['id'],draft['id'])
        self.assertEqual(self.sale(6,operation=operation).status_code,409)
        self.assertEqual((draft['amount'],draft['projected'],draft['sale']['projected_stock']),
                         (7500,before[1]+7500,before[0]-5))
        self.assertEqual(self.state(),before)
        with ThreadPoolExecutor(max_workers=2) as pool:
            results=list(pool.map(self.approval,[draft,draft]))
        self.assertTrue(all(result.status_code==200 for result in results))
        self.assertEqual(results[0].json(),results[1].json())
        self.assertEqual(self.state(),(before[0]-5,before[1]+7500,before[2]+1))
        brief=self.request('briefing').raise_for_status().json()
        self.assertEqual(brief['itemized_total'],7500)
        self.assertEqual(brief['itemized_sales'],[{'name':'Biscuit packet','quantity':5,'value':7500}])
        self.assertGreater(brief['collected'],0)
        oil=next(p for p in brief['inventory'] if p['id']=='oil')
        self.assertEqual((oil['stock'],oil['reorder'],oil['reorder_cost']),(0,4,47600))

    def test_cancel_and_reject_insufficient_stock(self):
        before=self.state()
        self.assertEqual(self.sale(before[0]+1).status_code,409)
        self.assertEqual(self.sale(customer='Amit').status_code,400)
        self.assertEqual(self.sale(0).status_code,400)
        draft=self.sale().raise_for_status().json()
        self.request('drafts/'+draft['id']+'/cancel',{}).raise_for_status()
        self.assertEqual(self.approval(draft).status_code,409)
        self.assertEqual(self.state(),before)
        self.assertEqual(self.request('briefing').json()['itemized_total'],0)

    def test_stock_revision_and_atomic_reversal(self):
        before=self.state()
        first=self.sale().raise_for_status().json()
        second=self.sale(4,customer='Sita').raise_for_status().json()
        self.approval(first).raise_for_status()
        stale=self.approval(second)
        self.assertEqual(stale.status_code,409)
        fresh=stale.json()['detail']['draft']
        self.assertEqual(fresh['sale']['projected_stock'],before[0]-9)
        reversal=self.request('reverse/'+first['id'],{}).raise_for_status().json()
        self.assertEqual(reversal['sale']['projected_stock'],before[0])
        self.request('drafts/'+reversal['id']+'/confirm',{'confirm':True,'reviewed_kind':'repayment',
            'review_revision':reversal['review_revision']}).raise_for_status()
        self.assertEqual(self.state(),(before[0],before[1],before[2]+2))
        self.assertEqual(self.request('briefing').json()['itemized_total'],0)

    def test_rollback_after_stock_and_ledger_updates(self):
        before=self.state()
        draft=self.sale().raise_for_status().json()
        with self.engine.begin() as c:
            c.exec_driver_sql("CREATE TRIGGER fail_item_link BEFORE UPDATE OF entry_id ON hb_sale_items "
                              "BEGIN SELECT RAISE(ABORT,'test rollback'); END")
        with self.assertRaises(IntegrityError):
            self.approval(draft)
        self.assertEqual(self.state(),before)
        self.assertEqual(self.request('briefing').json()['itemized_total'],0)
        with self.engine.begin() as c:
            c.exec_driver_sql('DROP TRIGGER fail_item_link')
        self.approval(draft).raise_for_status()
        self.assertEqual(self.state(),(before[0]-5,before[1]+7500,before[2]+1))
