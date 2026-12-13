from unittest import TestCase
from unittest.mock import patch

from fastapi.testclient import TestClient as AnonymousClient
from test_ledger import TestClient, app


class DemoSecurityTests(TestCase):
    def test_public_blocks_admin_in_both_workspaces(self):
        with TestClient(app) as client:
            paths = ('/api', '/sandbox/api')
            original = [client.get(path+'/backup').json()['tables'] for path in paths]
            with patch('app.DEMO_MODE','public'):
                for path in paths:
                    for route in ('backup','evaluation'):
                        self.assertEqual(client.get(path+'/'+route).status_code,403)
                    self.assertEqual(client.post(path+'/restore?mode=local',json={
                        'confirm':True,'backup':{'format':'hisabbol-7','tables':{}}}).status_code,403)
                    self.assertEqual(client.post(path+'/reset-sandbox',json={'confirm':True}).status_code,403)
                    config=client.get(path+'/config').json()
                    self.assertEqual(config['demo_mode'],'public')
                    self.assertTrue(config['fictional_data_only'])
            self.assertEqual([client.get(path+'/backup').json()['tables'] for path in paths],original)

    def test_local_requires_server_token_and_reset_stays_in_practice(self):
        with TestClient(app) as admin, AnonymousClient(app) as visitor:
            main=admin.get('/api/backup').json()['tables']
            practice=admin.get('/sandbox/api/backup').json()['tables']
            for route in ('backup','evaluation'):
                self.assertEqual(visitor.get('/sandbox/api/'+route).status_code,401)
            for route in ('restore','reset-sandbox'):
                self.assertEqual(visitor.post('/sandbox/api/'+route,json={'confirm':True},
                    headers={'Authorization':'Bearer invalid'}).status_code,401)
            with patch('app.ADMIN_TOKEN',''):
                self.assertEqual(admin.get('/api/backup').status_code,403)
            self.assertEqual(admin.get('/sandbox/api/backup').json()['tables'],practice)
            self.assertEqual(admin.post('/api/reset-sandbox',json={'confirm':True}).status_code,403)
            self.assertEqual(admin.get('/api/backup').json()['tables'],main)

    def test_limits_and_browser_headers(self):
        with TestClient(app) as client:
            for path in ('/api/interpret','/sandbox/api/interpret'):
                for body in (b'x'*16_385, iter([b'x'*8192,b'x'*8193])):
                    response=client.post(path,content=body,headers={'Content-Type':'application/json'})
                    self.assertEqual(response.status_code,413)
                    self.assertEqual(response.headers['cache-control'],'no-store')
                self.assertEqual(client.post(path,json={'text':'रमेश ने दो सौ रुपये वापस दिए।'}).status_code,200)
            for path in ('/','/sandbox/','/api/config'):
                headers=client.get(path).headers
                self.assertIn("frame-ancestors 'none'",headers['content-security-policy'])
                self.assertEqual(headers['x-frame-options'],'DENY')
                self.assertEqual(headers['x-content-type-options'],'nosniff')
                self.assertEqual(headers['referrer-policy'],'no-referrer')
                self.assertIn('microphone=(self)',headers['permissions-policy'])
            self.assertEqual(client.get('/openapi.json').status_code,404)
