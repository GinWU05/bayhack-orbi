"""编译获准的两份虚构剧本。仅提取明文；不执行 Markdown 或评分台脚本。"""
from pathlib import Path
import hashlib
import json
import re
import sys

root = Path(__file__).resolve().parents[1]
folder = root.parent / '剧本' / '律师职业探索游戏' / '01 剧本'
files = [folder / '加急费_诉讼互动剧本.md', folder / '黄霁律师文件' / 'Orbit_并购律师的一天_游戏剧本.md']
target = root / 'content' / 'rotation-scripts.js'


def litigation(md):
    acts = {}
    bodies = re.split(r'(?m)^## (\d{2}|END)　([^\n]+)\n', md)
    for k, name, content in zip(bodies[1::3], bodies[2::3], bodies[3::3]):
        if k == 'END':
            break
        act = acts['L' + k] = dict(title=name, lines=[], options=[])
        for raw in content.splitlines():
            s = raw.strip()
            if not s:
                continue
            if s.startswith('**留稿'):
                act['prompt'] = s.split('**')[-1].strip()
            elif s.startswith('**['):
                flag, text = re.fullmatch(r'\*\*\[(.+?)\]\*\* (.*)', s).groups()
                act['lines'].append([flag, text])
            elif s.startswith('**'):
                key, label = re.fullmatch(r'\*\*([A-C])　(.+)\*\*', s).groups()
                act['options'].append(dict(key=key, label=label))
            elif s.startswith('>'):
                echo, flag, jump = re.fullmatch(r'> (.+?)\s*〔记 (\w+) → (\d\d|END)〕', s).groups()
                act['options'][-1].update(echo=echo, flag=flag, jump=jump if jump == 'END' else 'L' + jump)
            elif s.startswith('*'):
                act['slug'] = s.strip('*')
            else:
                act['lines'].append(['',s])
        assert all('jump' in q for q in act['options'])
        assert len(act['options']) == (3 if k == '11' else 2)
    endings = [dict(id=k,title=title,flag=flag,text=body) for k,title,flag,body in
               re.findall(r'(?m)^### (E\d)　(.+?)　\[(.*?)\]\n\n([^\n]+)', md)]
    reflection = re.findall(r'(?m)^- [A-E]　(.+)$', md.split('## 个人复盘')[1])
    assert len(acts)==19 and len(endings)==6 and len(reflection)==5
    assert [k for k,v in acts.items() if 'prompt' in v]==['L02','L11','L15','L16','L17']
    return acts, endings, reflection


def table(part):
    return [[z.strip() for z in line.strip('|').split('|')]
            for line in part.splitlines() if line.startswith('|') and '---' not in line][1:]


def mergers(md):
    acts = {}
    bodies = re.split(r'(?m)^#### (M\d\d)：([^\n]+)\n', md)
    # A chapter's establishing paragraphs belong to its first interactive
    # node. Collect dialogue only up to choices, never the answer or rubric.
    openings = {}
    for chapter in re.split(r'(?m)^### 第[一二三四五六七八九十]+幕｜[^\n]+\n',md)[1:]:
        first = re.search(r'(?m)^#### (M\d\d)：',chapter)
        if first:
            openings[first[1]]=[v.strip() for v in chapter[:first.start()].splitlines() if v.strip()]
    for k, title, raw in zip(bodies[1::3],bodies[2::3],bodies[3::3]):
        part = raw.split('### ')[0].strip()
        act = acts[k] = dict(title=title.split('（')[0],options=[])
        before = re.split(r'(?m)^(?:[-|*]|参考答案：|主要观察：|后台：|审核规则：|反馈：)',part)[0]
        dialogue = openings.get(k,[]) + [v.strip() for v in before.splitlines() if v.strip() and
                                         not v.startswith(('界面读取','允许','玩家提交','问题：'))]
        act['lines'] = [['',v] for v in dialogue]
        if k=='M02':
            act['review'] = re.search(r'参考答案：.*?\n+黄律师：“(.+?)”',part)[1]
        if k in ['M09','M13','M15']:
            act['rows'] = table(part)
        elif k == 'M11':
            act['rows'] = re.findall(r'(?m)^- (第.+)$',part)
        else:
            for row in table(part):
                if re.fullmatch('[A-Z]',row[0]):
                    opt = dict(key=row[0], label=row[1], echo=row[2])
                    if len(row)>3:
                        opt['carry']=row[3]
                    act['options'].append(opt)
            for code,label in re.findall(r'(?m)^- ([A-H])\. (.+)$', part):
                act['options'].append(dict(key=code,label=label))
            assert 2<=len(act['options'])<=8,k
        match = re.search(r'参考答案：([A-H、]+)。',part)
        if match:
            act['correct']=match[1].replace('、','')
        if k=='M05':
            act['papers'] = [table(part),re.search(r'(?m)^2025年11月，.+',part)[0],re.search(r'(?m)^A银行.+',part)[0]]
        if k=='M18':
            act['versions']=re.findall(r'(?m)^第[58]\..+$',part)
    assert len(acts)==20
    assert {k:v['correct'] for k,v in acts.items() if 'correct' in v}==dict(M02='ABCF',M03='ABCDEH',M05='B',M12='C',M18='ABD')
    assert [len(acts[k]['rows']) for k in ['M09','M11','M13','M15']]==[8,6,4,4]
    assert len(acts['M18']['versions'])==4
    assert len(openings)==12 and any('现场' in r[1] for r in acts['M01']['lines'])
    assert all('参考答案' not in v and '主要观察' not in v for a in acts.values() for _,v in a['lines'])
    return acts


def build():
    src=[x.read_bytes() for x in files]
    cases, endings, reflection=litigation(src[0].decode('utf-8-sig'))
    cases.update(mergers(src[1].decode('utf-8-sig')))
    data=dict(version=1,sources=[hashlib.sha256(x).hexdigest() for x in src],cases=cases,endings=endings,reflection=reflection)
    return ('// 由 tools/prepare_rotation.py 从两份虚构剧本生成；只含结构化文本。\nwindow.ROTATION_TEXT='+
            json.dumps(data,ensure_ascii=False,indent=1).replace('<',r'\u003c')+';\n').encode('utf8')


if __name__=='__main__':
    b=build()
    if '--check' not in sys.argv:
        target.write_bytes(b)
    actual=target.read_bytes()
    assert actual==b, '剧本与编译结果不同，请先检查原文版本'
    print(target, len(b), hashlib.sha256(actual).hexdigest(), actual.splitlines()[0].decode())
    print('L01-L19 / E1-E6 / 5 drafts / M01-M20: OK')
