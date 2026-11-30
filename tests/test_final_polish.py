"""Transcript fixtures are not an acoustic accuracy benchmark."""
from unittest import TestCase
from fastapi.testclient import TestClient
from test_ledger import app

class FinalPolishTests(TestCase):
    def test_130_multilingual_command_variations(self):
        groups={
            'English': [('Give Ramesh {n} credit','credit'),('Ramesh owes me another {n}','credit'),('Ramesh put {n} on the tab','credit'),('Record {n} credit for Ramesh Sharma','credit'),('Sold goods on credit to Ramesh for {n}','credit'),('Ramesh paid me {n}','repayment'),('Got {n} from Ramesh','repayment'),('I received {n} rupees from Ramesh','repayment'),('Collect {n} from Ramesh','repayment'),('Ramesh paid back {n}','repayment')],
            'Hindi/Hinglish': [('Ramesh ko {n} ka samaan diya udhaar pe','credit'),('Ramesh ko {n} rupaye udhaar de do','credit'),('Ramesh ke account me jod {n}','credit'),('रमेश को {n} रुपये उधार दो','credit'),('रमेश के खाते में {n} रुपये जोड़ दो','credit'),('Ramesh ne {n} chuka diye','repayment'),('Ramesh ne {n} rupaye diye','repayment'),('Ramesh ne {n} wapas diye','repayment'),('रमेश ने {n} रुपये वापस दिए','repayment'),('रमेश ने {n} रुपये जमा किए','repayment')],
            'Marathi': [('रमेशला {n} रुपये उधारी द्या','credit'),('रमेशला {n} रुपयांची उधारी नोंदवा','credit'),('रमेशला {n} रुपये उधारीवर दिले','credit'),('रमेशने {n} रुपये परत दिले','repayment'),('रमेशने {n} रुपये भरले','repayment'),('रमेशकडून {n} रुपये मिळाले','repayment')]
        }
        with TestClient(app) as c:
            for language,patterns in groups.items():
                for pattern,kind in patterns:
                    for n in [75,125,300,500,750]:
                        text=pattern.format(n=n)
                        with self.subTest(language=language,text=text):
                            r=c.post('/sandbox/api/interpret',json={'text':text}).json()
                            self.assertEqual((r['status'],r['intent'],r['amount'],r.get('customer',{}).get('id')),('ready',kind,n*100,'ramesh'))
    def test_amount_fixtures(self):
        cases=[('one hundred',100),('two hundred and fifty',250),('three hundred seventy five',375),('one thousand two hundred',1200),('twenty five',25),('six hundred',600),('₹500.75',500.75),('Rs. 500',500),('1,250',1250),('1,00,000',100000),('सवा सौ',125),('ढाई सौ',250),('डेढ़ सौ',150),('दो सौ पचास',250),('तीन सौ',300),('साढ़े तीन सौ',350),('साढ़े चार सौ',450),('दीडशे',150),('अडीचशे',250),('पाचशे',500),('दोनशे पन्नास',250),('साडेतीनशे',350),('एक हजार',1000),('dedh hazaar',1500),('saadhe char sau',450),('Nahi, 450 kar do',450),('change it to 125.50',125.5),('75.25',75.25),('५००',500),('पंचावन्न',55)]
        with TestClient(app) as c:
            for text,n in cases:
                with self.subTest(text=text):self.assertEqual(c.post('/api/amount',json={'text':text}).json()['amount'],round(n*100))
    def test_unsafe_commands_do_not_create_drafts(self):
        cases=['Ramesh paid 500 tomorrow','Ramesh paid 500 rupees nahi','Ramesh will pay 500 tomorrow','Ramesh ko 500 udhaar mat do','रमेश को 500 उधार मत दो','रमेशने 500 रुपये देणार','Ramesh paid 300 or 500','Ramesh paid -300','Ramesh paid - 300','Ramesh paid zero rupees','Ramesh paid 300.123','Ramesh paid twenty one hundred rupees','Ramesh paid 1 lakh rupees','Ramesh paid 2 billion rupees','Ramesh and Sita paid 500','Ramesh paid 300 and then 500','Ramesh ko 500 diye','Maybe Ramesh paid 500','Do not record Ramesh paid 500','If Ramesh paid 500','Ramesh paid 300 या 500','Unknownperson paid 500']
        with TestClient(app) as c:
            before=c.get('/sandbox/api/dashboard').json()['outstanding']
            for text in cases:
                with self.subTest(text=text): self.assertNotEqual(c.post('/sandbox/api/interpret',json={'text':text}).json()['status'],'ready')
            self.assertEqual(c.get('/sandbox/api/dashboard').json()['outstanding'],before)
    def test_alternative_financial_signatures(self):
        cases=[(['Ramesh paid 500','Receive 500 rupees from Ramesh Sharma'],False,True),(['Ramesh paid 500','Ramesh paid 1500'],False,False),(['Ramesh paid 500','Sita paid 500'],False,False),(['Ramesh paid 500','Ramesh credit 500'],False,False),(['Ramesh paid 500','Ramesh will pay 500 tomorrow'],False,False),(['Amit paid 500','Amit Verma paid 500'],False,False),(['500','five hundred rupees'],True,True),(['500','1500'],True,False),(['500','five hundred and fifty'],True,False),(['Ramesh paid 500','Ramesh paid 500 nahi'],False,False)]
        with TestClient(app) as c:
            for alternatives,amount_reply,expected in cases:
                self.assertEqual(c.post('/api/voice/compare',json={'transcripts':alternatives,'amount_reply':amount_reply}).json()['agree'],expected,alternatives)
