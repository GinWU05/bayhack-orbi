"""Compile only the two reviewed UTF-8 story sources as data. No markdown execution."""
from pathlib import Path
import argparse
import hashlib
import json
import re

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'content/rotation-scripts.js'
PIN = {
    'loan': 'c45ef5a5f43850c87715bb4a18891dd0877b63907875bb912d0d0228529e25b3',
    'ma': '12aef403f29275e403ec987c2ca570de2fdd772512fb8a4acc373ffa72bbb3d1',
}


def read(name):
    b = (ROOT / f'content/scripts/{name}.md').read_bytes()
    # Git installations that check out CRLF should still verify the upstream blob.
    for candidate in (b, b.replace(b'\r\n', b'\n'), b.replace(b'\r\n', b'\n').replace(b'\n', b'\r\n')):
        if hashlib.sha256(candidate).hexdigest() == PIN[name]:
            return candidate.decode('utf8').replace('\r\n', '\n')
    raise ValueError(f'{name}: unreviewed source, check branch & story adapter before updating PIN')


def clean(s):
    return s.strip(' >\t').replace('*', '').replace('`', '').replace('<br>', ' ').strip()


def rows(text, pattern):
    return [[clean(cell) for cell in row.strip('|').split('|')]
            for row in text.splitlines() if re.match(pattern, row)]


def quotes(section):
    return [clean(line) for line in section.splitlines()
            if line.startswith('>') and clean(line)]


def parse_loan(text):
    head, terminal = text.split('### 终幕｜')
    intro = [clean(line[3:]) for line in head.split('## 二、')[0].splitlines() if re.match(r'[123]\. ', line)]
    chunks = re.split(r'(?m)^### 第 \d+ 幕｜', head)[1:]
    assert len(chunks) == 8 and len(intro) == 3
    scenes = {}
    endings = {}
    for i, chunk in enumerate(chunks, 1):
        name, rest = chunk.split('\n', 1)
        scenario, _, jump = rest.partition('> **→ 剧情承接')
        lines = quotes(scenario)
        day, time, title = re.match(r'(\S+) (\d+:\d+) · (.+?)（', name).groups()
        choices = rows(scenario, r'^\| \*\*[A-E]\*\* \|')
        assert ''.join(row[0] for row in choices) == ('ABCDE' if i == 8 else 'ABC')
        options = []
        for key, label, echo, tags in choices:
            # The score directions only describe observations; never add outcome points.
            directions = {dict(互动方式='interaction',节奏结构='rhythm',节奏='rhythm',
                               任务方式='task',关注='focus',成就反馈='feedback')[axis]: int(n)
                          for axis, n in re.findall(r'(互动方式|节奏结构|节奏|任务方式|关注|成就反馈) ([-+]?\d+)', tags)}
            skills = list(dict.fromkeys(re.findall(r'(?<![\u4e00-\u9fff])[核商文沟创辩](?![\u4e00-\u9fff])', tags)))
            options.append(dict(key=key, label=label, echo=echo, axes=directions, skills=skills))
        if i == 5:
            lines[-1] = lines[-1].split('（本幕')[0]
        effects = []
        if i in (5, 7):
            effects = [clean(line.split('）* ')[1]) for line in scenario.splitlines() if '  - *（若' in line]
            assert len(effects) == 2
        if i == 6:
            effects = [s.split(']：')[1] for s in lines if s.startswith('- [证据')]
            lines = ['  '.join(c.strip() for c in s.strip('|').split('|')) if s.startswith('|') else s
                     for s in lines if not s.startswith(('- [证据', '| 时间', '|---'))]
        if i == 8:
            for item in re.split(r'(?m)^> \*\*结局 ', scenario.split('**当晚 20:30')[0])[1:]:
                code, text = item.split('｜', 1)
                endings[code] = [clean(text.split('　')[0])] + [s.removeprefix('- ') for s in quotes(text)]
            lines = lines[-2:]
        scenes[f'L{i:02d}'] = dict(title=title, day=day, time=time, lines=lines, options=options,
                                  transition=clean(jump.split('：', 1)[1].splitlines()[0]) if jump else '',
                                  effects=effects)
    assert list(endings) == ['E1', 'E2', 'E3']
    return dict(cases=scenes, endings=endings, loanIntro=intro, survey=rows(terminal, r'^\| \*\*Q\d'))


def parse_merger(text):
    story, rest = text.split('### 第九幕｜')
    scenes = {}
    heads = re.split(r'(?m)^### 第.幕｜', story)[1:]
    assert len(heads) == 8
    for part in heads[1:]:
        heading, part = part.split('\n', 1)
        time, title = heading.split(' ', 1)
        while '#### M' in part:
            context, part = part.split('#### ', 1)
            key, part = part.split('：', 1)
            ask, part = part.split('\n', 1)
            choices, part = part.split('【解析·', 1)
            power, part = part.split('】', 1)
            part = part.split('\n', 1)[1]
            options = [dict(key=letter, label=label) for letter, label in re.findall(r'(?m)^- ([ABC])\. (.+)$', choices)]
            assert ''.join(row['key'] for row in options) == 'ABC'
            scenes[key] = dict(title=title, day='项目当日', time=time, lines=[clean(context.strip())],
                               ask=ask, options=options, power=power)
    assert list(scenes) == [f'M{i:02d}' for i in range(1, 9)]
    feel = rows(rest, r'^\| (?:压力感|消耗感|投入感|掌控感|再做意愿) ')
    prompts = rows(rest, r'^\| (?:主动核实|追问/|面对催促|起草一份|分工/)')
    assert len(feel) == len(prompts) == 5
    return dict(cases=scenes, maIntro=heads[0].split('\n', 1)[1].strip(), maFeel=feel,
                review=prompts, reviewLine=rest.split('小饼：“', 1)[1].split('”', 1)[0])


def main(check):
    data = parse_loan(read('loan'))
    ma = parse_merger(read('ma'))
    data['cases'].update(ma.pop('cases'))
    data.update(ma, sources=list(PIN.values()))
    assert len(data['survey']) == 4
    count = sum(len(a['options']) for a in data['cases'].values())
    assert count == 50
    body = json.dumps(data, ensure_ascii=False, indent=1).replace('<', r'\u003c')
    js = '// Generated by tools/prepare_rotation.py from content/scripts/*.md\nwindow.ROTATION_TEXT=' + body + ';\n'
    if not check:
        OUT.write_bytes(js.encode('utf8'))
    if OUT.read_text(encoding='utf8') != js:
        raise SystemExit('content/rotation-scripts.js is stale')
    b = OUT.read_bytes()
    print('verified: loan 8 + merger 8,', count, 'options, 3 endings, 4 + 5 self-reports')
    print(OUT, len(b), hashlib.sha256(b).hexdigest(), js.splitlines()[0])


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--check', action='store_true')
    main(parser.parse_args().check)
