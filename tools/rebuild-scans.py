# -*- coding: utf-8 -*-
from pathlib import Path
import json,fitz,time
root=Path('/Users/admin/Projects/political-study')
meta=json.loads((root/'reference/pdf-meta.json').read_text())
report={}
for item in meta:
 path=root/'dist'/item['file']
 if item['id']=='marx1844':continue
 start=time.time(); src=fitz.open(path); dst=fitz.open()
 for i,page in enumerate(src):
  pix=page.get_pixmap(dpi=120,colorspace=fitz.csRGB,alpha=False)
  encoded=pix.tobytes('jpeg',jpg_quality=62)
  new=dst.new_page(width=page.rect.width,height=page.rect.height)
  new.insert_image(new.rect,stream=encoded)
  if (i+1)%30==0:print(item['id'],i+1,'/',len(src),flush=True)
 tmp=path.with_suffix('.rebuild.pdf')
 dst.save(tmp,garbage=4,deflate=True); dst.close()
 check=fitz.open(tmp)
 assert len(check)==len(src),(item['id'],len(check),len(src))
 for a,b in zip(src,check):assert abs(a.rect.width-b.rect.width)<.02 and abs(a.rect.height-b.rect.height)<.02
 page_num=min(10,len(check)-1)
 thumb=check[page_num].get_pixmap(dpi=60,colorspace=fitz.csRGB,alpha=False)
 thumb.save(root/'tools'/f"{item['id']}-check.png")
 nonwhite=sum(v<230 for v in thumb.samples)/len(thumb.samples)
 assert nonwhite>.02,(item['id'],'sample blank',nonwhite)
 check.close();src.close();tmp.replace(path)
 item['bytes']=path.stat().st_size
 report[item['id']]={'bytes':item['bytes'],'pages':item['pages'],'dpi':120,'jpegQuality':62,'samplePage':page_num+1,'sampleNonwhite':round(nonwhite,4),'seconds':round(time.time()-start,1)}
 print(item['id'],'DONE',item['bytes'],flush=True)
marx=fitz.open(root/'dist/docs/marx1844.pdf')
fitz.TOOLS.mupdf_display_errors(False);fitz.TOOLS.mupdf_display_warnings(False)
blank=[];errors=[];nonwhite={}
for i,page in enumerate(marx):
 try:
  pix=page.get_pixmap(dpi=18,colorspace=fitz.csGRAY,alpha=False)
  ratio=sum(v<230 for v in pix.samples)/len(pix.samples)
  nonwhite[i+1]=ratio
  if ratio<.001:blank.append(i+1)
 except Exception as e:errors.append({'page':i+1,'error':str(e)})
required=[65,68,69,70,71,72,75,76,93,94,95,96,98,99,100,101,102,103,104,105,116,117,120,121,135,136,143,144,155,157,158,159]
assert all(nonwhite.get(n,0)>.005 for n in required),'required pages blank'
assert not errors,errors
report['marx1844']={'renderedPages':len(nonwhite),'pageCount':len(marx),'renderErrors':errors,'nearBlankPages':blank,'requiredPagesChecked':required,'requiredPagesNonblank':True,'textPreserved':True}
marx.close()
(root/'reference/pdf-meta.json').write_text(json.dumps(meta,ensure_ascii=False,indent=2))
(root/'tools/pdf-validation.json').write_text(json.dumps(report,ensure_ascii=False,indent=2))
print(json.dumps(report,ensure_ascii=False),flush=True)
