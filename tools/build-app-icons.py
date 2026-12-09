from pathlib import Path
import fitz
root=Path(__file__).resolve().parents[1]
svg='''<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 64 64"><rect width="64" height="64" fill="#922e2c"/><path d="M32 9 38 25 54 32 38 39 32 55 25 39 9 32 25 25Z" fill="#eeddbb"/></svg>'''
doc=fitz.open(stream=svg.encode(),filetype='svg')
for size,name in [(180,'apple-touch-icon.png'),(192,'app-icon-192.png'),(512,'app-icon-512.png')]:
    pix=doc[0].get_pixmap(matrix=fitz.Matrix(size/512,size/512),alpha=False)
    assert (pix.width,pix.height)==(size,size)
    pix.save(root/'dist/assets'/name)
    print(name,size,size)
