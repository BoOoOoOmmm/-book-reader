#import <Foundation/Foundation.h>
#import <React/RCTBridgeModule.h>

NS_ASSUME_NONNULL_BEGIN

/// iOS implementation of the Pdfium TurboModule.
/// Phase 0 alternative: back these methods with PDFKit (PDFDocument / PDFPage)
/// first — the ReaderEngine interface makes swapping in PDFium invisible.
/// Method signatures mirror apps/mobile/src/features/reader/pdf/NativePdfium.ts.
@interface Pdfium : NSObject

- (void)open:(NSString *)path
     resolve:(RCTPromiseResolveBlock)resolve
      reject:(RCTPromiseRejectBlock)reject;

- (void)closeWithResolve:(RCTPromiseResolveBlock)resolve
                  reject:(RCTPromiseRejectBlock)reject;

- (void)pageSize:(NSInteger)page
         resolve:(RCTPromiseResolveBlock)resolve
          reject:(RCTPromiseRejectBlock)reject;

- (void)renderTile:(NSInteger)page
             scale:(CGFloat)scale
                 x:(CGFloat)x
                 y:(CGFloat)y
             width:(CGFloat)width
            height:(CGFloat)height
           resolve:(RCTPromiseResolveBlock)resolve
            reject:(RCTPromiseRejectBlock)reject;

- (void)renderPageThumbnail:(NSInteger)page
                   maxWidth:(NSInteger)maxWidth
                    resolve:(RCTPromiseResolveBlock)resolve
                     reject:(RCTPromiseRejectBlock)reject;

- (void)extractText:(NSInteger)page
            resolve:(RCTPromiseResolveBlock)resolve
             reject:(RCTPromiseRejectBlock)reject;

- (void)searchPage:(NSInteger)page
             query:(NSString *)query
           resolve:(RCTPromiseResolveBlock)resolve
            reject:(RCTPromiseRejectBlock)reject;

@end

NS_ASSUME_NONNULL_END
