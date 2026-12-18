#include <android/bitmap.h>
#include <jni.h>

#include "fpdfview.h"
#include "fpdf_text.h"

namespace {

FPDF_DOCUMENT documentOf(jlong docPtr) {
  return reinterpret_cast<FPDF_DOCUMENT>(docPtr);
}

int pageIndexOf(jint page) {
  return page;
}

}  // namespace

extern "C" {

JNIEXPORT jlong JNICALL
Java_com_reader_pdf_PdfiumModule_nativeOpenDocument(JNIEnv* env, jobject,
                                                    jstring path) {
  const char* cpath = env->GetStringUTFChars(path, nullptr);
  FPDF_DOCUMENT doc = FPDF_LoadDocument(cpath, nullptr);
  env->ReleaseStringUTFChars(path, cpath);
  return reinterpret_cast<jlong>(doc);
}

JNIEXPORT void JNICALL
Java_com_reader_pdf_PdfiumModule_nativeCloseDocument(JNIEnv*, jobject,
                                                     jlong docPtr) {
  FPDF_CloseDocument(documentOf(docPtr));
}

JNIEXPORT jint JNICALL
Java_com_reader_pdf_PdfiumModule_nativePageCount(JNIEnv*, jobject,
                                                 jlong docPtr) {
  return FPDF_GetPageCount(documentOf(docPtr));
}

JNIEXPORT jfloatArray JNICALL
Java_com_reader_pdf_PdfiumModule_nativePageSize(JNIEnv* env, jobject,
                                                jlong docPtr, jint page) {
  FPDF_PAGE p = FPDF_LoadPage(documentOf(docPtr), pageIndexOf(page));
  if (!p) return nullptr;
  jfloatArray out = env->NewFloatArray(2);
  const float w = static_cast<float>(FPDF_GetPageWidthF(p));
  const float h = static_cast<float>(FPDF_GetPageHeightF(p));
  env->SetFloatArrayRegion(out, 0, 1, &w);
  env->SetFloatArrayRegion(out, 1, 1, &h);
  FPDF_ClosePage(p);
  return out;
}

JNIEXPORT void JNICALL
Java_com_reader_pdf_PdfiumModule_nativeRenderRect(JNIEnv* env, jobject,
                                                  jlong docPtr, jint page,
                                                  jobject bitmap, jfloat scale,
                                                  jfloat x, jfloat y,
                                                  jfloat width, jfloat height,
                                                  jint bgColor) {
  AndroidBitmapInfo info;
  if (AndroidBitmap_getInfo(env, bitmap, &info) != ANDROID_BITMAP_RESULT_SUCCESS)
    return;
  void* pixels = nullptr;
  if (AndroidBitmap_lockPixels(env, bitmap, &pixels) != ANDROID_BITMAP_RESULT_SUCCESS)
    return;

  FPDF_PAGE p = FPDF_LoadPage(documentOf(docPtr), pageIndexOf(page));
  if (p) {
    FPDF_BITMAP bmp = FPDFBitmap_CreateEx(info.width, info.height,
                                          FPDFBitmap_BGRA, pixels, info.stride);
    const FS_RECTF rect{0.f, 0.f, static_cast<float>(info.width),
                        static_cast<float>(info.height)};
    FPDFBitmap_FillRect(bmp, 0, 0, info.width, info.height, bgColor);
    FPDF_RenderPageBitmap(bmp, p, /*start_x=*/static_cast<int>(x * scale),
                          /*start_y=*/static_cast<int>(y * scale),
                          /*size_x=*/static_cast<int>(width * scale),
                          /*size_y=*/static_cast<int>(height * scale),
                          /*rotate=*/0, FPDF_ANNOT);
    FPDFBitmap_Destroy(bmp);
    FPDF_ClosePage(p);
  }
  AndroidBitmap_unlockPixels(env, bitmap);
}

JNIEXPORT jstring JNICALL
Java_com_reader_pdf_PdfiumModule_nativeExtractText(JNIEnv* env, jobject,
                                                   jlong docPtr, jint page) {
  FPDF_PAGE p = FPDF_LoadPage(documentOf(docPtr), pageIndexOf(page));
  if (!p) return env->NewStringUTF("");
  FPDF_TEXTPAGE text = FPDFText_LoadPage(p);
  std::string out;
  if (text) {
    const int count = FPDFText_CountChars(text);
    std::vector<unsigned short> buf(count);
    FPDFText_GetText(text, 0, count, buf.data());
    out.assign(reinterpret_cast<const char*>(buf.data()), count * 2);
    FPDFText_ClosePage(text);
  }
  FPDF_ClosePage(p);
  return env->NewStringUTF(out.c_str());
}

JNIEXPORT jfloatArray JNICALL
Java_com_reader_pdf_PdfiumModule_nativeSearchPage(JNIEnv* env, jobject,
                                                  jlong docPtr, jint page,
                                                  jstring query) {
  FPDF_PAGE p = FPDF_LoadPage(documentOf(docPtr), pageIndexOf(page));
  if (!p) return env->NewFloatArray(0);
  FPDF_TEXTPAGE text = FPDFText_LoadPage(p);
  std::vector<jfloat> rects;
  if (text) {
    const char* q = env->GetStringUTFChars(query, nullptr);
    // TODO(phase-0): convert UTF-8 query to FPDF_WIDESTRING and iterate
    // FPDFText_FindStart / FPDFText_FindNext, pushing x,y,w,h per hit.
    env->ReleaseStringUTFChars(query, q);
    FPDFText_ClosePage(text);
  }
  FPDF_ClosePage(p);
  jfloatArray out = env->NewFloatArray(static_cast<jsize>(rects.size()));
  if (!rects.empty())
    env->SetFloatArrayRegion(out, 0, static_cast<jsize>(rects.size()), rects.data());
  return out;
}

}  // extern "C"
