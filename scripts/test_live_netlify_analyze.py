import urllib.request
import urllib.error

boundary = '----WebKitFormBoundary7MA4YWxkTrZu0gW'
lines = [
    f'--{boundary}',
    'Content-Disposition: form-data; name="file"; filename="test.jpg"',
    'Content-Type: image/jpeg',
    '',
    'FAKEJPEGDATA',
    f'--{boundary}--',
    ''
]
body = '\r\n'.join(lines).encode('utf-8')

req = urllib.request.Request(
    'https://najdiyah-ksa.netlify.app/api/analyze',
    data=body,
    headers={
        'User-Agent': 'Mozilla/5.0',
        'Content-Type': f'multipart/form-data; boundary={boundary}'
    }
)

try:
    with urllib.request.urlopen(req, timeout=10) as r:
        print('Status:', r.status)
        print('Body:', r.read().decode('utf-8'))
except urllib.error.HTTPError as e:
    print('HTTPError:', e.code)
    print('Error Body:', e.read().decode('utf-8'))
except Exception as e:
    print('Error:', e)
