import Foundation
import PDFKit
import Vision
import AppKit
let args = CommandLine.arguments
let url=URL(fileURLWithPath:args[1])
guard let doc=PDFDocument(url:url) else { fatalError("open failed") }
print("PAGES \(doc.pageCount)")
let pages=args.count>2 ? args[2].split(separator:",").compactMap{Int($0)} : Array(1...min(doc.pageCount,8))
for n in pages {
 guard let p=doc.page(at:n-1) else {continue}
 var text=p.string ?? ""
 if text.count < 100 {
  let bounds=p.bounds(for:.mediaBox)
  let scale:CGFloat=1.7
  let image=NSImage(size:CGSize(width:bounds.width*scale,height:bounds.height*scale))
  image.lockFocus()
  NSColor.white.set(); NSRect(origin:.zero,size:image.size).fill()
  let ctx=NSGraphicsContext.current!.cgContext
  ctx.scaleBy(x:scale,y:scale)
  p.draw(with:.mediaBox,to:ctx)
  image.unlockFocus()
  var rect=NSRect(origin:.zero,size:image.size)
  guard let cg=image.cgImage(forProposedRect:&rect,context:nil,hints:nil) else {continue}
  let req=VNRecognizeTextRequest()
  req.recognitionLevel = .accurate
  req.recognitionLanguages=["zh-Hans","en-US"]
  req.usesLanguageCorrection=true
  try VNImageRequestHandler(cgImage:cg).perform([req])
  text=(req.results ?? []).compactMap{$0.topCandidates(1).first?.string}.joined(separator:"\n")
 }
 print("\n===== PDF PAGE \(n) =====\n\(text)")
}
