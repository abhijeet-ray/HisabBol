from datetime import datetime, timedelta, timezone
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest import TestCase
from unittest.mock import patch
from uuid import uuid4

from test_ledger import TestClient, app
import app as ledger


class BriefingTests(TestCase):
    def setUp(self):
        self.folder=TemporaryDirectory()
        self.addCleanup(self.folder.cleanup)
        self.engine=ledger.db_engine(Path(self.folder.name)/'briefing.db')
        self.addCleanup(self.engine.dispose)
        self.enterContext(patch('app.demo_engine',self.engine))
        self.client=self.enterContext(TestClient(app))
        with self.engine.begin() as connection:
            for table in reversed(ledger.BACKUP_TABLES):
                connection.execute(ledger.delete(table))

    def request(self, route, payload=None):
        path='/sandbox/api/'+route
        result=self.client.get(path) if payload is None else self.client.post(path,json=payload)
        return result.raise_for_status().json()

    def customer(self,name):
        return self.request('customers',{'name':name})['id']

    def draft(self,customer,kind,amount):
        return self.request('drafts',{'customer_id':customer,'kind':kind,'amount':amount,'operation_id':uuid4().hex})

    def post(self,customer,kind,amount):
        draft=self.draft(customer,kind,amount)
        return self.request('drafts/'+draft['id']+'/confirm',{
            'confirm':True,'reviewed_kind':kind,'review_revision':draft['review_revision']})

    def test_daily_totals_promises_and_pending_review_are_separate(self):
        a,b,c=[self.customer(name) for name in ('Fiction A','Fiction B','Fiction C')]
        self.post(a,'credit',9000)
        self.post(a,'repayment',1200)
        self.post(b,'credit',4000)
        self.post(c,'credit',1000)
        self.post(c,'repayment',1000)
        pending=self.draft(a,'credit',500)
        day=datetime.now(ledger.IST).date()
        for customer,amount,due in ((a,3000,day),(b,700,day),(a,500,day+timedelta(days=1))):
            self.request('promises',{'customer_id':customer,'amount':amount,'due':due.isoformat(),'confirm':True})
        before=self.request('backup')['tables']
        main=self.client.get('/api/briefing').raise_for_status().json()
        report=self.request('briefing')
        closed=self.request('closing')
        self.assertEqual((report['credit'],report['collected'],report['outstanding']), (14000,2200,11800))
        self.assertEqual((closed['credit'],closed['collected'],closed['outstanding']), (14000,2200,11800))
        self.assertEqual(report['outstanding_customers'],2)
        self.assertEqual(report['highest'],{'name':'Fiction A','balance':7800})
        self.assertEqual((report['due_count'],report['due_amount']), (2,3700))
        self.assertEqual([p['name'] for p in report['due_promises']],['Fiction A','Fiction B'])
        self.assertNotEqual(main['highest'],report['highest'])
        self.assertEqual(self.client.get('/api/briefing').json(),main)
        self.assertEqual(self.request('backup')['tables'],before)
        with self.engine.connect() as connection:
            state=connection.execute(ledger.select(ledger.drafts.c.status).where(
                ledger.drafts.c.id==pending['id'])).scalar_one()
        self.assertEqual(state,'pending')

    def test_empty_ledger_and_day_with_only_old_activity(self):
        report=self.request('briefing')
        self.assertEqual((report['credit'],report['collected'],report['outstanding_customers'],
                          report['due_count'],report['priority_count']), (0,0,0,0,0))
        self.assertIsNone(report['highest'])
        self.assertEqual(report['priorities'],[])
        customer=self.customer('Fiction old balance')
        old=(datetime.now(ledger.IST)-timedelta(days=45)).isoformat()
        with self.engine.begin() as connection:
            connection.execute(ledger.insert(ledger.entries).values(
                id=uuid4().hex,customer_id=customer,kind='credit',amount=1200,created=old,note='Fiction'))
        report=self.request('briefing')
        self.assertEqual((report['entries_today'],report['outstanding']), (0,1200))
        self.assertEqual(report['priorities'],[{'name':'Fiction old balance','aged':1200}])

    def test_overdue_pulse_priorities_are_read_only(self):
        first=self.customer('Fiction oldest')
        second=self.customer('Fiction recent')
        today=datetime.now(ledger.IST).date()
        with self.engine.begin() as connection:
            connection.execute(ledger.insert(ledger.promises),[
                dict(id=uuid4().hex,customer_id=first,amount=1500,due=(today-timedelta(days=5)).isoformat(),status='open'),
                dict(id=uuid4().hex,customer_id=second,amount=2500,due=(today-timedelta(days=2)).isoformat(),status='open'),
                dict(id=uuid4().hex,customer_id=second,amount=3000,due=(today-timedelta(days=8)).isoformat(),status='cancelled'),
                dict(id=uuid4().hex,customer_id=first,amount=500,due=today.isoformat(),status='open'),
            ])
        self.post(first,'credit',8000)
        self.post(first,'repayment',2000)
        before=self.request('backup')['tables']
        report=self.request('briefing')
        self.assertEqual((report['outstanding'],report['collected']), (6000,2000))
        self.assertEqual((report['overdue_count'],report['overdue_amount'],report['due_count']), (2,4000,1))
        self.assertEqual([p['name'] for p in report['overdue_promises']],['Fiction oldest','Fiction recent'])
        self.assertNotIn('sales',report)
        self.assertEqual(self.request('backup')['tables'],before)

    def test_ist_midnight_and_public_history_cap(self):
        customer=self.customer('Fiction midnight')
        instant=datetime(2026,12,9,18,30,tzinfo=timezone.utc)

        class Clock(datetime):
            @classmethod
            def now(cls,tz=None):
                return instant.astimezone(tz)

        with self.engine.begin() as connection:
            rows=[
                dict(id=uuid4().hex,customer_id=customer,kind='credit',amount=100,
                     created='2026-12-09T23:59:59+05:30',note='Fiction'),
                *[dict(id=uuid4().hex,customer_id=customer,kind='credit',amount=50,
                       created='2026-12-10T00:00:00+05:30',note='Fiction') for _ in range(205)],
            ]
            connection.execute(ledger.insert(ledger.entries),rows)
        with patch('app.datetime',Clock), patch('app.DEMO_MODE','public'):
            report=self.request('briefing')
            closing=self.request('closing')
            visible=self.request('dashboard')
            self.assertEqual(len(visible['history']),200)
            self.assertEqual((report['date'],report['credit'],report['outstanding']), ('2026-12-10',10250,10350))
            self.assertEqual((closing['credit'],closing['opening']), (10250,100))
            self.assertNotIn('history',report)
            self.assertEqual(self.client.get('/sandbox/api/backup').status_code,403)
