from unittest import TestCase

from test_ledger import TestClient, app


class NaturalConversationTests(TestCase):
    def test_twelve_natural_transcripts(self):
        cases = (
            ('Ramesh returned two hundred rupees', 'repayment', 20000, None, 'ramesh'),
            ('Ramesh ne do sau wapas diye', 'repayment', 20000, None, 'ramesh'),
            ('Ramesh ko saadhe teen sau udhaar likh do', 'credit', 35000, None, 'ramesh'),
            ('रमेश ने ढाई सौ रुपये वापस दिए।', 'repayment', 25000, None, 'ramesh'),
            ('रमेशने दोनशे रुपये परत दिले.', 'repayment', 20000, None, 'ramesh'),
            ('Ramesh ka remaining balance batao', 'balance', None, None, 'ramesh'),
            ('रमेशचे किती पैसे बाकी आहेत?', 'balance', None, None, 'ramesh'),
            ('Usne abhi 200 wapas diye', 'repayment', 20000, 'ramesh', 'ramesh'),
            ('Uska balance batao', 'balance', None, 'ramesh', 'ramesh'),
            ('He returned another 100 rupees', 'repayment', 10000, 'ramesh', 'ramesh'),
            ('त्याने आणखी शंभर रुपये परत दिले', 'repayment', 10000, 'ramesh', 'ramesh'),
            ('Sita Patilने don she रुपये परत दिले', 'repayment', 20000, 'ramesh', 'sita'),
        )
        with TestClient(app) as client:
            for command, kind, paise, context, customer in cases:
                with self.subTest(command=command):
                    result = client.post('/sandbox/api/interpret', json={
                        'text': command, 'context_id': context}).raise_for_status().json()
                    self.assertEqual(
                        (result['status'], result['intent'], result['amount'], result['customer']['id']),
                        ('answer' if kind == 'balance' else 'ready', kind, paise, customer))

    def test_unsafe_and_ambiguous_transcripts_preserve_ledger(self):
        cases = (
            ('Ramesh ne 500 nahi diye', 'unsafe'),
            ('Ramesh ne 500 nahi, 300 diye', 'unsafe'),
            ('Ramesh ko 500 aur Sita ko 200 udhaar do', 'multiple'),
            ('Ramesh ko 500 aur Suresh ko 200 udhaar do', 'multiple'),
            ('Amit paid 50', 'customer'),
            ('He returned another 100 rupees to Unknown', 'customer'),
            ('Ramesh paid 3 kg', 'amount'),
            ('Ramesh paid 500 yesterday', 'date'),
            ('Ramesh paid 50 on credit', 'intent'),
        )
        with TestClient(app) as client:
            before = client.get('/sandbox/api/backup').json()['tables']
            pending = client.get('/sandbox/api/evaluation').json()['pending_drafts']
            for command, reason in cases:
                with self.subTest(command=command):
                    result = client.post('/sandbox/api/interpret', json={
                        'text': command, 'context_id': 'ramesh'}).raise_for_status().json()
                    self.assertEqual((result['status'], result['reason']), ('clarify', reason))
            self.assertEqual(client.get('/sandbox/api/backup').json()['tables'], before)
            self.assertEqual(client.get('/sandbox/api/evaluation').json()['pending_drafts'], pending)
