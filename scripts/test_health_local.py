from fastapi.testclient import TestClient
import sys, os
sys.path.insert(0, os.path.abspath('backend'))
from app.main import app

client = TestClient(app)
resp = client.get('/health')
print('Status:', resp.status_code)
print('Response JSON:', resp.json())
