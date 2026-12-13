"""Read-only physical counts and recorded ledger explanations."""
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest import TestCase
from unittest.mock import patch
from uuid import uuid4

from test_ledger import app, TestClient
import app as ledger


class ProofTests(TestCase):
    def setUp(self):
        directory=self.enterContext(TemporaryDirectory())
        self.engine=ledger.db_engine(Path(directory)/'proof.db')
        self.addCleanup(self.engine.dispose)
        self.enterContext(patch('app.demo_engine',self.engine))
        self.client=self.enterContext(TestClient(app))

    def post(self,route,payload):
        return self.client.post('/sandbox/api/'+route,json=payload).raise_for_status().json()

    def proof(self,text,product_context=None):
        return self.post('proof',{'text':text,'product_context':product_context})

    def tables(self):
        with self.engine.connect() as c:
            return {table.name:c.execute(ledger.select(table)).all() for table in ledger.m.sorted_tables}

    def sale(self):
        return self.post('sales/draft',{'text':'Ramesh ko 5 biscuit packet udhaar diye','operation_id':uuid4().hex})

    def confirm(self,draft):
        return self.post('drafts/'+draft['id']+'/confirm',{'confirm':True,'reviewed_kind':draft['kind'],
                         'review_revision':draft['review_revision']})

    def test_counts_corrections_and_ambiguity_leave_every_table_unchanged(self):
        draft=self.sale()
        before=self.tables()
        count=self.proof('Biscuit ke 17 packet hain, stock check karo.')
        self.assertEqual((count['kind'],count['expected'],count['reported'],count['difference']),('count',24,17,-7))
        self.assertEqual(self.proof('Check physical stock: seventeen biscuit packets.')['difference'],-7)
        self.assertEqual(self.proof('Correct count to 24',count['id'])['difference'],0)
        self.assertEqual(self.proof('Check physical stock: 0 oil bottles.')['difference'],0)
        self.assertEqual(self.proof('Check physical stock: 0 biscuit packets.')['reported'],0)
        self.assertEqual(self.proof('Check physical stock: -2 biscuit packets.')['kind'],'count_needed')
        self.assertEqual(self.proof('Check physical stock: 17 packets.')['kind'],'product_needed')
        self.assertEqual(self.proof('Check physical stock: 17 biscuit packets and 2 tea packs.')['kind'],'product_needed')
        self.assertEqual(self.proof('Mera stock verify karo')['kind'],'count_needed')
        self.assertEqual(self.proof('Correct count to 18')['kind'],'count_needed')
        self.assertEqual(self.proof("Explain Amit's outstanding balance")['kind'],'customer_needed')
        self.assertEqual(self.post('interpret',{'text':'Biscuit ke 17 packet hain, stock check karo.'})['reason'],'unsafe')
        self.assertIsNone(self.post('amount',{'text':'Correct count to 18'})['amount'])
        self.assertEqual(self.tables(),before)
        self.assertEqual(self.confirm(draft)['status'],'saved')

    def test_customer_and_stock_evidence_distinguish_opening_sales_and_reversal(self):
        self.post('customers',{'name':'Fiction New'})
        blank=self.proof('Explain Fiction New outstanding balance')
        self.assertEqual((blank['opening'],blank['count'],blank['evidence']),(None,0,[]))
        draft=self.sale()
        self.confirm(draft)
        posted=self.proof("Explain Ramesh's outstanding balance.")
        self.assertEqual((posted['balance'],posted['opening']),(132500,125000))
        self.assertEqual(posted['opening']+posted['credit']-posted['payments']+posted['adjustments'],posted['balance'])
        self.assertEqual(posted['evidence'][0]['product'],'Biscuit packet')
        stock=self.proof('Biscuit ka stock itna kaise hua?')
        self.assertEqual((stock['expected'],stock['units_sold'],stock['units_restored']),(19,5,0))
        self.confirm(self.post('reverse/'+draft['id'],{}))
        before=self.tables()
        after=self.proof('Ramesh ka itna udhaar kaise hua?')
        self.assertEqual((after['balance'],after['adjustments']),(125000,-7500))
        restored=self.proof('Biscuit ka stock itna kaise hua?')
        self.assertEqual((restored['expected'],restored['units_sold'],restored['units_restored']),(24,5,5))
        self.assertTrue(any(row['reversal'] for row in restored['evidence']))
        self.assertEqual(self.tables(),before)
