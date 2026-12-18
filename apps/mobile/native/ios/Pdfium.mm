#import "Pdfium.h"

@implementation Pdfium

RCT_EXPORT_MODULE(Pdfium)

- (dispatch_queue_t)methodQueue {
  return dispatch_queue_create("com.reader.pdfium", DISPATCH_QUEUE_SERIAL);
}

RCT_EXPORT_METHOD(open:(NSString *)path
                  resolve:(RCTPromiseResolveBlock)resolve
                  reject:(RCTPromiseRejectBlock)reject) {
  // Phase 0 (PDFKit path):
  //   NSURL *url = [NSURL fileURLWithPath:path];
  //   PDFDocument *doc = [[PDFDocument alloc] initWithURL:url];
  //   resolve(@{ @"pageCount": @(doc.pageCount),
  //              @"firstPageWidth": @(firstPage.bounds.size.width),
  //              @"firstPageHeight": @(firstPage.bounds.size.height),
  //              @"hasTextLayer": @([firstPage.string length] > 0) });
  reject(@"UNIMPLEMENTED", @"Wire to PDFKit or PDFium — see Pdfium.h", nil);
}

RCT_EXPORT_METHOD(close:(RCTPromiseResolveBlock)resolve
                  reject:(RCTPromiseRejectBlock)reject) {
  resolve(nil);
}

RCT_EXPORT_METHOD(pageSize:(NSInteger)page
                  resolve:(RCTPromiseResolveBlock)resolve
                  reject:(RCTPromiseRejectBlock)reject) {
  reject(@"UNIMPLEMENTED", @"Wire to PDFKit or PDFium — see Pdfium.h", nil);
}

RCT_EXPORT_METHOD(renderTile:(NSInteger)page
                  scale:(CGFloat)scale
                  x:(CGFloat)x
                  y:(CGFloat)y
                  width:(CGFloat)width
                  height:(CGFloat)height
                  resolve:(RCTPromiseResolveBlock)resolve
                  reject:(RCTPromiseRejectBlock)reject) {
  reject(@"UNIMPLEMENTED", @"Wire to PDFKit or PDFium — see Pdfium.h", nil);
}

RCT_EXPORT_METHOD(renderPageThumbnail:(NSInteger)page
                  maxWidth:(NSInteger)maxWidth
                  resolve:(RCTPromiseResolveBlock)resolve
                  reject:(RCTPromiseRejectBlock)reject) {
  reject(@"UNIMPLEMENTED", @"Wire to PDFKit or PDFium — see Pdfium.h", nil);
}

RCT_EXPORT_METHOD(extractText:(NSInteger)page
                  resolve:(RCTPromiseResolveBlock)resolve
                  reject:(RCTPromiseRejectBlock)reject) {
  reject(@"UNIMPLEMENTED", @"Wire to PDFKit or PDFium — see Pdfium.h", nil);
}

RCT_EXPORT_METHOD(searchPage:(NSInteger)page
                  query:(NSString *)query
                  resolve:(RCTPromiseResolveBlock)resolve
                  reject:(RCTPromiseRejectBlock)reject) {
  reject(@"UNIMPLEMENTED", @"Wire to PDFKit or PDFium — see Pdfium.h", nil);
}

@end
