import unittest
from unittest.mock import patch

from fastapi.testclient import TestClient

from app.api.rate_limits import ApiRateLimits, POST_LIMITS
from app.main import app
from app.quantum.main import app as quantum_app


class ApiRateLimitTests(unittest.TestCase):
    def test_all_post_routes_have_a_limit_and_reject_before_body_validation(self):
        for service in (app, quantum_app):
            client = TestClient(service, client=('192.0.2.10', 50000))
            other_client = TestClient(service, client=('192.0.2.11', 50000))
            for route in service.routes:
                if 'POST' not in getattr(route, 'methods', ()):
                    continue
                with self.subTest(path=route.path):
                    self.assertIn(route.path, POST_LIMITS)
                    with patch.dict(POST_LIMITS, {route.path: 1}):
                        self.assertEqual(client.post(route.path, json={}).status_code, 422)
                        with self.assertLogs('uvicorn.error.api', level='INFO') as logs:
                            response = client.post(route.path, json={})
                        self.assertEqual(response.status_code, 429)
                        self.assertGreater(int(response.headers['Retry-After']), 0)
                        self.assertIn(f'route={route.path} status=429', logs.output[0])
                        self.assertEqual(other_client.post(route.path, json={}).status_code, 422)

    def test_reads_share_a_budget_and_health_is_exempt(self):
        client = TestClient(app, client=('192.0.2.12', 50000))
        with patch.object(ApiRateLimits, 'READ_LIMIT', 1):
            self.assertEqual(client.get('/api/reactions/concepts').status_code, 200)
            self.assertEqual(client.get('/api/reactions/library').status_code, 429)
            self.assertEqual(client.get('/api/health').status_code, 200)
