from unittest import TestCase
from uuid import uuid4

from test_ledger import TestClient, app


class HisabGuardTests(TestCase):
    def test_quantities_and_prices(self):
        units = "kg kilogram kilo gram g litre liter ml dozen packet pack piece pcs किलो ग्राम लीटर दर्जन पैकेट डझन लिटर".split()
        with TestClient(app) as client:
            def amount(command):
                return client.post('/sandbox/api/interpret', json={'text': command}).json()['amount']

            for unit in units:
                with self.subTest(unit=unit):
                    self.assertIsNone(amount(f'Ramesh paid ३ {unit}'))
                    reply = client.post('/api/amount', json={'text': f'make it ३ {unit}'}).json()
                    self.assertIsNone(reply['amount'])
            for phrase, expected in [
                ('2 kg rice for 150 rupees', 15000), ('2kg for ₹1,25,000.75', 12500075),
                ('२ किलो for १५० रुपये', 15000), ('2 kg for 150', None),
                ('2 kg for 150 rupees or 200 rupees', None), ('2 kg for ₹1000001', None),
                ('₹500', 50000), ('500 rupaye', 50000), ('ढाई सौ रुपये', 25000),
            ]:
                with self.subTest(phrase=phrase):
                    self.assertEqual(amount(f'Ramesh bought {phrase} on credit'), expected)

    def test_effective_dates(self):
        with TestClient(app) as client:
            for date in ['yesterday', 'last week', 'previous month', 'tomorrow', 'बीते कल',
                         'कल', 'काल', 'उद्या', '2026-12-01', '01/12/2026', '8 December 2026']:
                with self.subTest(date=date):
                    result = client.post('/api/interpret', json={'text': f'Ramesh paid 500 {date}'}).json()
                    self.assertEqual((result['reason'], result['intent'], result['amount'],
                                      result['candidates'][0]['id']), ('date', 'repayment', 50000, 'ramesh'))
                    reply = client.post('/api/amount', json={'text': f'make it 500 {date}'}).json()
                    self.assertIsNone(reply['amount'])
                    self.assertEqual(reply['proposed_amount'], 50000)
            for text in ['Do not record Ramesh paid 500 yesterday', 'Maybe Ramesh paid 500 tomorrow']:
                self.assertEqual(client.post('/api/interpret', json={'text': text}).json()['reason'], 'unsafe')

    def test_server_rejects_conflicting_review(self):
        with TestClient(app) as client:
            draft = client.post('/sandbox/api/drafts', json={
                'customer_id': 'ramesh', 'kind': 'credit', 'amount': 101,
                'operation_id': uuid4().hex}).json()
            path = '/sandbox/api/drafts/' + draft['id']
            before = client.get('/sandbox/api/backup').json()['tables']
            pending = client.get('/sandbox/api/evaluation').json()['pending_drafts']
            result = client.post(path + '/confirm', json={'confirm': True, 'reviewed_kind': 'repayment', 'review_revision': draft['review_revision']})
            self.assertEqual(result.status_code, 409)
            self.assertEqual(client.get('/sandbox/api/backup').json()['tables'], before)
            self.assertEqual(client.get('/sandbox/api/evaluation').json()['pending_drafts'], pending)
            self.assertEqual(client.post(path + '/cancel', json={}).status_code, 200)
