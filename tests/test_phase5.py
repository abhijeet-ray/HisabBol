from unittest import TestCase
from unittest.mock import patch

from test_ledger import TEST_ADMIN_TOKEN, TestClient, app


class DictationCompatibilityTests(TestCase):
    def test_dictated_transcripts_preserve_financial_terms(self):
        cases=(
            ('  RAMESH\n   CREDIT  ₹350.  ','ready','credit',35000,None),
            ('रमेश को\n saadhe teen sau उधार लिख दो।','ready','credit',35000,None),
            ('Sita Patilने दोनशे रुपये परत दिले！','ready','repayment',20000,None),
            ('Don’t record Ramesh credit ₹350.','clarify','unknown',None,'unsafe'),
            ('Ramesh paid ₹500\n yesterday…','clarify','repayment',50000,'date'),
            ('Ramesh credit 1\n000.','clarify','credit',None,'amount'),
        )
        with TestClient(app) as client:
            before=client.get('/sandbox/api/backup').json()['tables']
            for text,status,kind,amount,reason in cases:
                with self.subTest(text=text):
                    result=client.post('/sandbox/api/interpret',json={'text':text}).raise_for_status().json()
                    self.assertEqual((result['status'],result['intent'],result['amount'],result.get('reason')),
                                     (status,kind,amount,reason))
            self.assertEqual(client.get('/sandbox/api/backup').json()['tables'],before)

    def test_maintenance_token_is_absent_from_config_and_assets(self):
        with TestClient(app) as client:
            for mode in ('public','local'):
                with patch('app.DEMO_MODE',mode):
                    for path in ('/api/config','/sandbox/api/config','/','/app.js','/smart.js','/live.js'):
                        response=client.get(path).raise_for_status()
                        self.assertNotIn(TEST_ADMIN_TOKEN,response.text)
                        self.assertNotIn('HISABBOL_ADMIN_TOKEN',response.text)
