from concurrent.futures import ThreadPoolExecutor
from threading import Barrier
from uuid import uuid4
from unittest import TestCase
from sqlalchemy import func,select

from test_ledger import TestClient, app
import app as app_module


class TransactionIntegrityTests(TestCase):
    def setUp(self):
        self.client_context = TestClient(app)
        self.client = self.client_context.__enter__()
        self.customer = self.client.post('/sandbox/api/customers', json={
            'name': 'Integrity ' + uuid4().hex[:12]}).json()['id']

    def tearDown(self):
        self.client_context.__exit__(None, None, None)

    def state(self):
        backup=self.client.get('/sandbox/api/backup').json()['tables']
        customer=next(p for p in self.client.get('/sandbox/api/dashboard').json()['customers']
                      if p['id']==self.customer)
        entries={row['id'] for row in backup['hb_entries'] if row['customer_id']==self.customer}
        receipts=sum(row['entry_id'] in entries for row in backup['hb_receipts'])
        return len(entries),receipts,customer['balance']

    def pending(self):
        token=app_module.workspace.set(True)
        try:
            with app_module.engine.connect() as connection:
                return connection.execute(select(func.count()).select_from(app_module.drafts).where(
                    app_module.drafts.c.customer_id==self.customer,
                    app_module.drafts.c.status=='pending')).scalar_one()
        finally:
            app_module.workspace.reset(token)

    def create(self, amount=1000, operation=None, kind='credit'):
        body={'customer_id':self.customer,'kind':kind,'amount':amount,'operation_id':operation or uuid4().hex}
        response=self.client.post('/sandbox/api/drafts',json=body)
        self.assertEqual(response.status_code,200,response.text)
        return response.json()

    def test_stale_balance_and_credit_limit_require_fresh_review(self):
        reviewed=self.create()
        intervening=self.create(250)
        self.client.post(f"/sandbox/api/drafts/{intervening['id']}/confirm",
                         json={'confirm':True,'reviewed_kind':'credit',
                               'review_revision':intervening['review_revision']}).raise_for_status()
        before=self.state()
        response=self.client.post(f"/sandbox/api/drafts/{reviewed['id']}/confirm",
            json={'confirm':True,'reviewed_kind':'credit','review_revision':reviewed['review_revision']})
        self.assertEqual(response.status_code,409)
        self.assertEqual(response.json()['detail']['code'],'review_changed')
        self.assertEqual(response.json()['detail']['draft']['balance'],250)
        self.assertEqual(response.json()['detail']['draft']['projected'],1250)
        self.assertEqual(self.state(),before)
        self.assertEqual(self.pending(),1)

        limited=self.create(100)
        self.client.post(f"/sandbox/api/customers/{self.customer}/profile",
                         json={'credit_limit':50}).raise_for_status()
        response=self.client.post(f"/sandbox/api/drafts/{limited['id']}/confirm",
            json={'confirm':True,'reviewed_kind':'credit','review_revision':limited['review_revision']})
        self.assertEqual(response.status_code,409)
        self.assertEqual(response.json()['detail']['code'],'review_changed')
        self.assertTrue(response.json()['detail']['draft']['limit_exceeded'])

    def test_confirmation_retry_returns_immutable_receipt(self):
        draft=self.create()
        path=f"/sandbox/api/drafts/{draft['id']}/confirm"
        approval={'confirm':True,'reviewed_kind':'credit','review_revision':draft['review_revision']}
        self.assertEqual(self.client.post(path,json={'confirm':True,'reviewed_kind':'credit'}).status_code,422)
        first=self.client.post(path,json=approval).raise_for_status().json()
        later=self.create(200)
        self.client.post(f"/sandbox/api/drafts/{later['id']}/confirm",
            json={'confirm':True,'reviewed_kind':'credit','review_revision':later['review_revision']}).raise_for_status()
        retry=self.client.post(path,json=approval).raise_for_status().json()
        self.assertEqual(retry['receipt'],first['receipt'])
        self.assertEqual(retry['balance'],first['receipt']['after'])
        self.assertNotEqual(retry['balance'],self.state()[2])

    def test_creation_retry_conflict_concurrency_and_intentional_duplicates(self):
        self.assertEqual(self.client.post('/sandbox/api/drafts',json={
            'customer_id':self.customer,'kind':'credit','amount':100}).status_code,422)
        operation=uuid4().hex
        body={'customer_id':self.customer,'kind':'credit','amount':1200,'operation_id':operation}
        barrier=Barrier(6)
        def create_same(_):
            barrier.wait(timeout=10)
            return self.client.post('/sandbox/api/drafts',json=body)
        with ThreadPoolExecutor(max_workers=6) as pool:
            responses=list(pool.map(create_same,range(6)))
        self.assertEqual([r.status_code for r in responses],[200]*6)
        self.assertEqual(len({r.json()['id'] for r in responses}),1)
        conflict=self.client.post('/sandbox/api/drafts',json={**body,'amount':1300})
        self.assertEqual(conflict.status_code,409)
        intentional=[self.create(1200,uuid4().hex),self.create(1200,uuid4().hex)]
        self.assertNotEqual(intentional[0]['id'],intentional[1]['id'])
        first=self.client.post(f"/sandbox/api/drafts/{intentional[0]['id']}/confirm",json={
            'confirm':True,'reviewed_kind':'credit','review_revision':intentional[0]['review_revision']})
        first.raise_for_status()
        stale=self.client.post(f"/sandbox/api/drafts/{intentional[1]['id']}/confirm",json={
            'confirm':True,'reviewed_kind':'credit','review_revision':intentional[1]['review_revision']})
        self.assertEqual(stale.status_code,409)
        fresh=stale.json()['detail']['draft']
        self.client.post(f"/sandbox/api/drafts/{fresh['id']}/confirm",json={
            'confirm':True,'reviewed_kind':'credit','review_revision':fresh['review_revision']}).raise_for_status()
        self.assertEqual(self.state(),(2,2,2400))

    def test_correction_is_atomic_retryable_and_invalidates_old_draft(self):
        original=self.create(50000)
        path=f"/sandbox/api/drafts/{original['id']}/correct"
        operation=uuid4().hex
        corrected=self.client.post(path,json={'amount':45000,'operation_id':operation}).raise_for_status().json()
        retry=self.client.post(path,json={'amount':45000,'operation_id':operation}).raise_for_status().json()
        self.assertEqual(retry['id'],corrected['id'])
        self.assertEqual(corrected['amount'],45000)
        self.assertEqual(self.client.post(f"/sandbox/api/drafts/{original['id']}/confirm",
            json={'confirm':True,'reviewed_kind':'credit','review_revision':original['review_revision']}).status_code,409)
        self.assertEqual(self.state()[1],0)
        failed=self.client.post(f"/sandbox/api/drafts/{corrected['id']}/correct",
                                json={'amount':0,'operation_id':uuid4().hex})
        self.assertEqual(failed.status_code,422)
        self.assertEqual(self.pending(),1)
        self.client.post(f"/sandbox/api/drafts/{corrected['id']}/confirm",json={
            'confirm':True,'reviewed_kind':'credit','review_revision':corrected['review_revision']}).raise_for_status()
        self.assertEqual(self.state()[1],1)

    def test_failed_repayment_correction_rolls_back_and_keeps_original(self):
        credit=self.create(50000)
        self.client.post(f"/sandbox/api/drafts/{credit['id']}/confirm",json={
            'confirm':True,'reviewed_kind':'credit','review_revision':credit['review_revision']}).raise_for_status()
        repayment=self.create(40000,kind='repayment')
        before=self.state()
        failed=self.client.post(f"/sandbox/api/drafts/{repayment['id']}/correct",json={
            'amount':60000,'operation_id':uuid4().hex})
        self.assertEqual(failed.status_code,400)
        self.assertEqual(self.state(),before)
        self.assertEqual(self.pending(),1)
        self.client.post(f"/sandbox/api/drafts/{repayment['id']}/confirm",json={
            'confirm':True,'reviewed_kind':'repayment','review_revision':repayment['review_revision']}).raise_for_status()
        self.assertEqual(self.state()[2],10000)

    def test_correction_racing_confirmation_never_posts_both_versions(self):
        draft=self.create(700)
        barrier=Barrier(2)
        def confirm():
            barrier.wait(timeout=10)
            return self.client.post(f"/sandbox/api/drafts/{draft['id']}/confirm",json={
                'confirm':True,'reviewed_kind':'credit','review_revision':draft['review_revision']})
        def correct():
            barrier.wait(timeout=10)
            return self.client.post(f"/sandbox/api/drafts/{draft['id']}/correct",json={
                'amount':600,'operation_id':uuid4().hex})
        with ThreadPoolExecutor(max_workers=2) as pool:
            outcomes=[f.result() for f in [pool.submit(confirm),pool.submit(correct)]]
        self.assertEqual(sorted(r.status_code for r in outcomes),[200,409])
        if outcomes[0].status_code==200:
            self.assertEqual(self.state(),(1,1,700))
            self.assertEqual(self.pending(),0)
        else:
            self.assertEqual(self.state(),(0,0,0))
            self.assertEqual(self.pending(),1)

    def test_operation_ids_and_review_state_are_workspace_scoped(self):
        operation=uuid4().hex
        main=self.client.post('/api/drafts',json={
            'customer_id':'ramesh','kind':'credit','amount':100,'operation_id':operation}).raise_for_status().json()
        sandbox=self.client.post('/sandbox/api/drafts',json={
            'customer_id':self.customer,'kind':'credit','amount':100,'operation_id':operation}).raise_for_status().json()
        self.assertNotEqual(main['id'],sandbox['id'])
