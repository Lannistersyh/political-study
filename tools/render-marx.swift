import Foundation
import PDFKit
import AppKit
let doc=PDFDocument(url:URL(fileURLWithPath:"/Users/admin/Downloads/马克思《1844年经济学哲学手稿》（2014）.pdf"))!
for n in [65,71,96,102,103,135] {
 let image=doc.page(at:n-1)!.thumbnail(of:NSSize(width:850,height:1200),for:.mediaBox)
 let rep=NSBitmapImageRep(data:image.tiffRepresentation!)!
 let out=URL(fileURLWithPath:"/Users/admin/Projects/political-study/reference/marx-\(n).png")
 try! rep.representation(using:.png,properties:[:])!.write(to:out)
}
