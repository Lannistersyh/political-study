from pathlib import Path
import fitz,json,math,re

root=Path('/Users/admin/开发项目/political-study')
src=Path('/Users/admin/Downloads/西方马克思主义概论（第二版） (衣俊卿) (Z-Library).pdf')
fitz.TOOLS.mupdf_display_errors(False)
doc=fitz.open(src)
texts=[p.get_text() for p in doc]
done=set()
for i,page in enumerate(doc):
    for image in page.get_images():
        xref=image[0]
        if xref in done: continue
        done.add(xref)
        pix=fitz.Pixmap(doc,xref)
        rects=page.get_image_rects(xref)
        if not rects: continue
        rect=rects[0]
        scale=min(1,120/(pix.width*72/rect.width),120/(pix.height*72/rect.height))
        if scale<1: pix=fitz.Pixmap(pix,max(1,math.ceil(pix.width*scale)),max(1,math.ceil(pix.height*scale)),None)
        if pix.n>3: pix=fitz.Pixmap(fitz.csRGB,pix)
        page.replace_image(xref,stream=pix.tobytes('jpeg',jpg_quality=62))
    if (i+1)%100==0: print('Optimised',i+1,'/',len(doc),flush=True)

parts=[]
for num,(start,end) in enumerate([(1,176),(177,313),(314,424)],1):
    name=f'western-marxism-{num}.pdf'
    out=root/'dist/docs'/name
    part=fitz.open()
    part.insert_pdf(doc,from_page=start-1,to_page=end-1,links=False)
    part.save(out,garbage=4,deflate=True)
    check=fitz.open(out)
    assert len(check)==end-start+1
    for local,page in enumerate(check):
        assert page.get_text()==texts[start+local-1],('OCR text changed',start+local)
        pix=page.get_pixmap(dpi=16,colorspace=fitz.csGRAY,alpha=False)
        assert pix.width>0 and pix.height>0
    assert out.stat().st_size<24*1048576
    parts.append(dict(file='docs/'+name,startPage=start,endPage=end,bytes=out.stat().st_size))
    print('Saved',name,out.stat().st_size,flush=True)
    for n in [5,23,363]:
        if start<=n<=end:check[n-start].get_pixmap(matrix=fitz.Matrix(1.25,1.25),alpha=False).save(str(root/f'outputs/western-marxism-p{n}.png'))
    check.close();part.close()

chapters=[('导论',1),('卢卡奇的物化理论和辩证法思想',15),('科尔施的马克思主义观',47),('葛兰西的市民社会理论和实践哲学构想',67),('布洛赫的乌托邦精神论和希望哲学',91),('霍克海默和阿多诺的社会批判理论',122),('马尔库塞和弗洛姆的性格结构批判理论',171),('哈贝马斯的交往行为理论',226),('萨特的存在主义马克思主义',266),('阿尔都塞的结构主义马克思主义',308),('列斐伏尔的日常生活批判和都市革命思想',342)]
source=dict(id='western-marxism',title='西方马克思主义概论（第二版）',author='衣俊卿',edition='北京大学出版社，2019年8月第2版；2021年7月第3次印刷',isbn='978-7-301-30659-8',pages=424,file=parts[0]['file'],parts=parts,originalBytes=src.stat().st_size,bytes=sum(x['bytes'] for x in parts),description='哲学拓展参考：从物化、社会批判、交往行为到日常生活，延伸《1844手稿》的阅读。',pageConvention='正文书内页码加6即PDF文件页序。全书按原顺序分段载入，阅读窗口始终显示全书PDF页序。',chapters=[dict(id=f'western-{i:02}',title=title,bookPage=p,pdfPage=p+6,label='导论' if i==0 else f'第{i}章') for i,(title,p) in enumerate(chapters)],verification=dict(editionPage=4,contentsPages=[5,6],chapterStartPages=[p+6 for _,p in chapters],reviewedPages=[4,5,6,7,21,23,34,53,73,97,128,177,222,232,272,314,348,350,363,424],method='核对版权页、目录及各章起始页；保留全部424页与原OCR文字，优化扫描图片并按章节边界分段载入。'))
references=dict(sourceId='western-marxism',summary='以《1844手稿》为哲学主线，沿人的活动、社会关系与需要，进一步阅读西方马克思主义的不同问题视角。',paths=[dict(id='western-reification',title='从异化劳动到物化问题',focus='卢卡奇 · 物化和物化意识',text='对读劳动产品、生产活动与社会关系：当人的关系表现为物的关系时，人的意识如何受到影响？分别用自己的话解释对象化、异化与物化。',sourcePages=[23],unitIds=['marx-02','marx-03','marx-04','marx-06']),dict(id='western-having',title='从人的需要到占有与生存',focus='弗洛姆 · 重占有的生存方式',text='从《1844手稿》关于需要和人的丰富性的讨论出发，对读弗洛姆的占有与生存问题：物品增加，是否就意味着人的能力和关系更加丰富？',sourcePages=[222],unitIds=['marx-10','marx-11']),dict(id='western-everyday',title='从社会性到日常生活批判',focus='列斐伏尔 · 日常生活批判',text='把个体与社会、感性活动和实践的问题放进日常生活中，追问工作、消费与生活安排如何联系人的自由发展；再返回原典辨认论证的起点。',sourcePages=[363],unitIds=['marx-09','marx-12'])])
data_path=root/'dist/data.js'
raw=data_path.read_text()
data=json.loads(raw.split('=',1)[1].strip().removesuffix(';'))
data['sources']=[x for x in data['sources'] if x['id']!='western-marxism']+[source]
data['philosophy']['references']=references
data_path.write_text('window.STUDY_DATA='+json.dumps(data,ensure_ascii=False,separators=(',',':'))+';\n')
(root/'reference/western-marxism-meta.json').write_text(json.dumps(source,ensure_ascii=False,indent=2))
obsolete=root/'dist/docs/western-marxism.pdf'
if obsolete.exists():obsolete.unlink()
print(json.dumps({'pages':424,'parts':len(parts),'bytes':source['bytes'],'textPreserved':True,'allPagesRendered':True},ensure_ascii=False),flush=True)
