"""Check the published game, its sources and the backend without third-party packages."""
import hashlib
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def main():
    names = set()
    bad = []
    for line in (ROOT/'SHA256SUMS').read_text(encoding='utf-8').splitlines():
        expected, name = line.split('  ', 1)
        path = (ROOT/name).resolve()
        if not path.is_relative_to(ROOT) or name in names:
            raise SystemExit('Invalid manifest entry: ' + name)
        names.add(name)
        if not path.is_file() or hashlib.sha256(path.read_bytes()).hexdigest() != expected:
            bad.append(name)
    required = {'index.html', 'start.py', 'backend/server.py', 'src/entry-voice.js',
                'src/moss-voice.js', 'src/index.template'}
    if not required <= names:
        bad.extend(sorted(required - names))
    for file in ROOT.iterdir():
        if file.name=='PLAY.html':
            if file.read_bytes() != (ROOT/'index.html').read_bytes():
                bad.append('PLAY.html is stale: run python tools/standalone.py')
        elif file.suffix.lower() == '.html' and file.name != 'index.html':
            bad.append('unexpected HTML: ' + file.name)
    if bad:
        raise SystemExit('Missing or changed files:\n' + '\n'.join(bad))
    print('OK:', len(names), 'files; index.html SHA-256:',
          hashlib.sha256((ROOT/'index.html').read_bytes()).hexdigest())


if __name__ == '__main__':
    main()
