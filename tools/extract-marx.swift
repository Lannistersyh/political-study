import Foundation
import PDFKit
let path = "/Users/admin/Downloads/马克思《1844年经济学哲学手稿》（2014）.pdf"
let document = PDFDocument(url: URL(fileURLWithPath:path))!
var pages:[[String:Any]]=[]
print("pages \(document.pageCount)")
for i in 0..<document.pageCount { let s=document.page(at:i)?.string ?? ""; pages.append(["page":i+1,"text":s]); if i<12 { print("PAGE \(i+1) CHARS \(s.count): \(s.prefix(400))") } }
let data=try! JSONSerialization.data(withJSONObject:pages, options:[.prettyPrinted,.withoutEscapingSlashes])
try! data.write(to:URL(fileURLWithPath:"/Users/admin/Projects/political-study/reference/marx-pages.json"))
