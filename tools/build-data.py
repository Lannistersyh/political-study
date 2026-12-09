import json,pathlib,collections
r=pathlib.Path('/Users/admin/Projects/political-study')
def read(n): return json.loads((r/'reference'/n).read_text())
d={'philosophy':read('philosophy.json'),'history':read('history.json'),'sources':read('pdf-meta.json'),'images':read('image-sources.json')}
expanded=[read('expanded-2024.json'),read('expanded-2025-2026.json')]
questions=[];by_exam={}
for q in d['history']['exercises']:
    q['subject']='history';by_exam[(q.get('year'),q.get('originalNumber'))]=len(questions);questions.append(q)
for group in expanded:
    for q in group['exercises']:
        key=(q.get('year'),q.get('originalNumber'))
        if key in by_exam:
            old=questions[by_exam[key]];questions[by_exam[key]]={**old,**q,'id':old['id'],'relatedLesson':q.get('relatedLesson') or old.get('relatedLesson')}
        else: by_exam[key]=len(questions);questions.append(q)
for q in questions:
    s=q.get('questionSource')
    if s:q['sources']=[{'file':s['file'],'pages':s['pages']}]
    q['origin']='核验真题 · 原题节录' if q.get('transcriptionNote') and '节录' in q['transcriptionNote'] else '核验真题 · 教学解析'
    assert q['type'] in ('single','multi') and len(q['options'])==4
    assert set(q['answer']) <= set(o['key'] for o in q['options'])
d['history']['exercises']=questions
d['courses']=expanded[1]['lessons'];d['essays']=expanded[0]['essays']
d['contentVerification']={str(x.get('year') or '2025-2026'):x.get('verification') for x in expanded}
for year in (2024,2025,2026):
    qs=[q for q in questions if q.get('year')==year]
    assert len(qs)==33,(year,len(qs))
    assert len([q for q in qs if q['type']=='single'])==16
    assert len([q for q in qs if q['type']=='multi'])==17
    assert sorted(q['originalNumber'] for q in qs)==list(range(1,34))
for e in d['essays']:assert sum(p['maxPoints'] for p in e['referencePoints'])==10
assert len({q['id'] for q in questions})==len(questions)
(r/'dist/data.js').write_text('window.STUDY_DATA = '+json.dumps(d,ensure_ascii=False,separators=(',',':'))+';\n')
print(f"{len(d['philosophy']['units'])} classic units; {len(d['history']['timeline'])} history nodes; {len(questions)} questions; {len(d['courses'])} exam lessons; {len(d['essays'])} essays")
print(dict(collections.Counter(q['subject'] for q in questions)))
