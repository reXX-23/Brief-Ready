import json
import zipfile
from pathlib import Path

for path in Path('web/test-results').glob('workspaces-*/trace.zip'):
    print(path.parent.name)
    with zipfile.ZipFile(path) as trace:
        seen = set()
        for name in trace.namelist():
            if name.endswith('.network'):
                for raw in trace.read(name).splitlines():
                    entry = json.loads(raw)
                    snap = entry.get('snapshot', {})
                    url = snap.get('request', {}).get('url', '')
                    if '/dashboard' in url and '/_next/' not in url:
                        print('network', snap.get('response', {}).get('status'), url)
            if name.endswith('.trace'):
                for raw in trace.read(name).splitlines():
                    entry = json.loads(raw)
                    if entry.get('type') == 'frame-snapshot':
                        url = entry['snapshot'].get('frameUrl')
                        if url not in seen:
                            seen.add(url)
                            print('page', url)
                    if entry.get('type') == 'event' and entry.get('method') in ('pageError', 'navigated'):
                        print(entry.get('method'), entry.get('params'))
                    if entry.get('type') == 'console' and entry.get('messageType') == 'error':
                        print('console', entry.get('text'))
