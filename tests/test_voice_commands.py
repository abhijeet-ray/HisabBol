from unittest import TestCase
from fastapi.testclient import TestClient
from test_ledger import app

class VoiceCommandTests(TestCase):
    def test_natural_voice_variations(self):
        with TestClient(app) as c:
            rows=[('I received 500 rupees from Ramesh today','repayment',50000,'ramesh'),('Sita paid back 200.','repayment',20000,'sita'),('Ramesh ne 500 rupaye diye','repayment',50000,'ramesh'),('Ramesh ko 450 rupaye udhaar de do','credit',45000,'ramesh'),('रमेश को सवा सौ रुपये उधार दो','credit',12500,'ramesh'),('रमेशने दोनशे रुपये परत दिले','repayment',20000,'ramesh'),('Ramesh ko saadhe char sau udhaar do','credit',45000,'ramesh'),('Sita payment mila 200','repayment',20000,'sita'),('Ramesh ko 500 account mein jod do','credit',50000,'ramesh')]
            for text,kind,amount,customer in rows:
                with self.subTest(text=text):
                    r=c.post('/sandbox/api/interpret',json={'text':text}).json()
                    self.assertEqual((r['status'],r['intent'],r['amount'],r.get('customer',{}).get('id')),('ready',kind,amount,customer),r)
            for text in ['Ramesh ko - 300 credit','Ramesh ko 300 or 500 credit','Ramesh ko 300 credit mat do','Ramesh and Sita paid 500']:
                self.assertNotEqual(c.post('/sandbox/api/interpret',json={'text':text}).json()['status'],'ready',text)
    def test_amount_only_reply(self):
        with TestClient(app) as c:
            for text,n in [('Rs. 500',50000),('₹ 200',20000),('दो सौ पचास रुपये',25000),('Nahi, saadhe char sau kar do',45000),('make it 125.50',12550),('amount is 200',20000),('दोनशे पन्नास रुपये',25000),('500.',50000),('500 rupees',50000),('.50',None),('- 500',None),('Ramesh paid 300',None),('300 or 500',None)]:
                with self.subTest(text=text): self.assertEqual(c.post('/api/amount',json={'text':text}).json()['amount'],n)
