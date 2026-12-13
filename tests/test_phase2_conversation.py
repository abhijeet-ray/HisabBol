"""Independent transcript cases for contextual and INR shorthand handling."""
from pathlib import Path
from unittest import TestCase

from test_ledger import TestClient, app


class PhaseTwoConversationTests(TestCase):
    def test_classified_transcripts_never_write(self):
        cases = Path(__file__).with_name('hisabcore_phase2_challenge.txt')
        root = '/sandbox/api/'
        with TestClient(app) as client:
            before = client.get(root + 'backup').raise_for_status().json()['tables']
            for line in cases.read_text(encoding='utf-8-sig').splitlines():
                command, specification = line.split('|')
                action, *terms = specification.split()
                with self.subTest(command=command, context=terms[2:]):
                    body = {'text': command}
                    if len(terms) == 3:
                        body['context_id'] = terms[2]
                    route = 'amount' if action == 'A' else 'interpret'
                    result = client.post(root + route, json=body).raise_for_status().json()
                    if action == 'A':
                        self.assertEqual(result['amount'], None if terms[0] == '-' else int(terms[0]))
                    elif action == '?':
                        self.assertEqual((result['status'], result['reason']), ('clarify', terms[0]))
                        self.assertNotIn('customer', result)
                    else:
                        intent, status = {'B': ('balance', 'answer'), 'C': ('credit', 'ready'),
                                          'R': ('repayment', 'ready')}[action]
                        amount = None if action == 'B' else int(terms[1])
                        self.assertEqual((result['status'], result['intent'], result['customer']['id'],
                                          result['amount']), (status, intent, terms[0], amount))
            self.assertEqual(client.get(root + 'backup').raise_for_status().json()['tables'], before)
