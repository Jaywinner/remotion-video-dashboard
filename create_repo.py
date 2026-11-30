import urllib.request
import json
import os

url = 'https://api.github.com/user/repos'
data = json.dumps({
    'name': 'remotion-video-dashboard',
    'description': 'Standalone Remotion 16:9 video generator dashboard with Gemini AI & FFmpeg rendering',
    'private': False
}).encode('utf-8')

token = os.environ.get('GITHUB_TOKEN')
req = urllib.request.Request(url, data=data, method='POST')
req.add_header('Authorization', f'Bearer {token}')
req.add_header('Accept', 'application/vnd.github+json')
req.add_header('Content-Type', 'application/json')

try:
    with urllib.request.urlopen(req) as resp:
        print("Success:", resp.read().decode('utf-8'))
except urllib.error.HTTPError as e:
    print('HTTP Error:', e.code, e.read().decode('utf-8'))
