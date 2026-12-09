import fitz, pathlib, json, time
root=pathlib.Path('/Users/admin/Projects/political-study')
out=root/'dist/docs'; out.mkdir(exist_ok=True)
files=[('marx1844','马克思《1844年经济学哲学手稿》（2014）.pdf'),('exam-analysis','政治讲真题-试卷解析.pdf'),('recent-exams','政治近3年试卷.pdf'),('exam-papers','政治讲真题-试卷分册.pdf')]
meta=[]
for slug,name in files:
    src=pathlib.Path('/Users/admin/Downloads')/name
    doc=fitz.open(src)
    info={'id':slug,'title':name[:-4],'pages':len(doc),'file':f'docs/{slug}.pdf','originalBytes':src.stat().st_size}
    doc.rewrite_images(dpi_threshold=145,dpi_target=125,quality=68,bitonal=False)
    dest=out/f'{slug}.pdf'
    doc.save(dest,garbage=4,deflate=True)
    info['bytes']=dest.stat().st_size;meta.append(info)
    print(json.dumps(info,ensure_ascii=False),flush=True)
    doc.close()
(root/'reference/pdf-meta.json').write_text(json.dumps(meta,ensure_ascii=False,indent=2))
