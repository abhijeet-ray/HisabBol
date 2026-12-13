"""Preclassified transcript challenges and isolated financial integration."""
from pathlib import Path
from unittest import TestCase
from uuid import uuid4

from test_ledger import TestClient, app


def challenge_rows():
    fixture = Path(__file__).with_name('hisabcore_challenge.txt')
    for line in fixture.read_text(encoding='utf-8-sig').splitlines():
        command, spec = line.split('|')
        yield command, spec.split()


class HisabCoreTests(TestCase):
    def test_preclassified_transcripts_leave_all_tables_unchanged(self):
        with TestClient(app) as client:
            base = '/sandbox/api/'
            before = client.get(base + 'backup').raise_for_status().json()['tables']
            for command, (action, *terms) in challenge_rows():
                with self.subTest(command=command):
                    body = {'text': command}
                    if len(terms) == 3:
                        body['context_id'] = terms[2]
                    route = 'amount' if action == 'A' else 'interpret'
                    result = client.post(base + route, json=body).raise_for_status().json()
                    if action == 'A':
                        expected = None if terms[0] == '-' else int(terms[0])
                        self.assertEqual(result['amount'], expected)
                    elif action == '?':
                        self.assertEqual((result['status'], result['reason']), ('clarify', terms[0]))
                        if terms[0] != 'customer':
                            self.assertIsNone(result['amount'])
                        self.assertNotIn('customer', result)
                    else:
                        intent, status = {'R': ('repayment', 'ready'), 'C': ('credit', 'ready'),
                                          'B': ('balance', 'answer')}[action]
                        self.assertEqual((result['status'], result['intent'], result['customer']['id'],
                                          result['amount']),
                                         (status, intent, terms[0],
                                          None if action == 'B' else int(terms[1])))
            self.assertEqual(client.get(base + 'backup').raise_for_status().json()['tables'], before)

    def test_read_review_correct_confirm_and_replay(self):
        with TestClient(app) as client:
            base = '/sandbox/api/'

            def request(route, body=None):
                if body is None:
                    return client.get(base + route).raise_for_status().json()
                return client.post(base + route, json=body).raise_for_status().json()

            customer = request('customers', {'name': 'Fiction Core Asha'})['id']
            before = request('backup')['tables']
            for command in ('I paid Fiction Core Asha ₹70', 'Fiction Core Asha paid USD 50',
                            'Fiction Core Asha ko 100 dollars credit', 'Fiction Core Asha ला ९० रुपये उधारी देऊ नका'):
                self.assertEqual(request('interpret', {'text': command})['status'], 'clarify')
            self.assertEqual(request('backup')['tables'], before)

            parsed = request('interpret', {'text': 'Fiction Core Asha credit INR50'})
            self.assertEqual((parsed['status'], parsed['customer']['id'], parsed['amount']), ('ready', customer, 5000))
            draft = request('drafts', {'customer_id': customer, 'kind': parsed['intent'],
                                      'amount': parsed['amount'], 'operation_id': uuid4().hex})
            self.assertEqual(request('backup')['tables']['hb_entries'], before['hb_entries'])
            self.assertIsNone(request('amount', {'text': 'Make it USD90'})['amount'])
            self.assertIsNone(request('amount', {'text': 'Do not make it 90'})['amount'])
            correction = request('amount', {'text': 'Nahi, INR75 kar do'})['amount']
            self.assertEqual(correction, 7500)
            revised = request(f"drafts/{draft['id']}/correct", {'amount': correction, 'operation_id': uuid4().hex})

            def approval(d, confirm):
                return {'confirm': confirm, 'reviewed_kind': d['kind'], 'review_revision': d['review_revision']}

            def confirm(d, body):
                return client.post(base + f"drafts/{d['id']}/confirm", json=body)

            self.assertEqual(confirm(draft, approval(draft, True)).status_code, 409)
            self.assertEqual(confirm(revised, approval(revised, False)).status_code, 400)
            self.assertEqual(request('backup')['tables']['hb_entries'], before['hb_entries'])
            saved = confirm(revised, approval(revised, True)).raise_for_status().json()
            self.assertEqual(confirm(revised, approval(revised, True)).raise_for_status().json(), saved)
            self.assertEqual(request(f"receipts/{saved['id']}")['after'], 7500)

            parsed = request('interpret', {'text': 'I received INR25 from Fiction Core Asha'})
            self.assertEqual((parsed['intent'], parsed['amount']), ('repayment', 2500))
            draft = request('drafts', {'customer_id': parsed['customer']['id'], 'kind': parsed['intent'],
                                      'amount': parsed['amount'], 'operation_id': uuid4().hex})
            saved = confirm(draft, approval(draft, True)).raise_for_status().json()
            self.assertEqual(request(f"receipts/{saved['id']}")['after'], 5000)
            entries = [entry for entry in request('dashboard')['history'] if entry['customer_id'] == customer]
            self.assertCountEqual([(e['kind'], e['amount']) for e in entries], [('credit', 7500), ('repayment',2500)])


