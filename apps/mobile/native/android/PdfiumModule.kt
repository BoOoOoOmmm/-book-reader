package com.reader.pdf

import android.graphics.Bitmap
import android.graphics.Color
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.ReadableMap
import com.facebook.react.bridge.WritableNativeArray
import com.facebook.react.module.annotations.ReactModule
import java.util.concurrent.Executors

@ReactModule(name = PdfiumModule.NAME)
class PdfiumModule(reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

    companion object {
        const val NAME = "Pdfium"

        init {
            System.loadLibrary("pdfiumjni")
        }
    }

    private val renderPool = Executors.newFixedThreadPool(3)
    private var docPtr: Long = 0

    override fun getName() = NAME

    @ReactMethod
    fun open(path: String, promise: Promise) {
        renderPool.execute {
            try {
                require(docPtr == 0L) { "a document is already open" }
                docPtr = nativeOpenDocument(path)
                val pageCount = nativePageCount(docPtr)
                val first = nativePageSize(docPtr, 0)
                val hasText = nativeExtractText(docPtr, 0).isNotBlank()
                promise.resolve(
                    Arguments.from(mapOf(
                        "pageCount" to pageCount,
                        "firstPageWidth" to first.first,
                        "firstPageHeight" to first.second,
                        "hasTextLayer" to hasText,
                    ))
                )
            } catch (e: Exception) {
                docPtr = 0
                promise.reject("OPEN_FAILED", e.message, e)
            }
        }
    }

    @ReactMethod
    fun close(promise: Promise) {
        renderPool.execute {
            if (docPtr != 0L) nativeCloseDocument(docPtr)
            docPtr = 0
            promise.resolve(null)
        }
    }

    @ReactMethod
    fun pageSize(page: Int, promise: Promise) {
        renderPool.execute {
            try {
                check(docPtr != 0L) { "no document open" }
                val size = nativePageSize(docPtr, page)
                promise.resolve(
                    Arguments.from(mapOf("width" to size.first, "height" to size.second))
                )
            } catch (e: Exception) {
                promise.reject("PAGE_SIZE_FAILED", e.message, e)
            }
        }
    }

    @ReactMethod
    fun renderTile(
        page: Int,
        scale: Float,
        x: Float,
        y: Float,
        width: Float,
        height: Float,
        promise: Promise,
    ) {
        renderPool.execute {
            try {
                check(docPtr != 0L) { "no document open" }
                val bitmap = Bitmap.createBitmap(
                    (width * scale).toInt().coerceAtMost(4096),
                    (height * scale).toInt().coerceAtMost(4096),
                    Bitmap.Config.ARGB_8888,
                )
                nativeRenderRect(docPtr, page, bitmap, scale, x, y, width, height, Color.WHITE)
                promise.resolve(encodeBitmap(bitmap))
            } catch (e: Exception) {
                promise.reject("RENDER_FAILED", e.message, e)
            }
        }
    }

    @ReactMethod
    fun renderPageThumbnail(page: Int, maxWidth: Int, promise: Promise) {
        renderPool.execute {
            try {
                check(docPtr != 0L) { "no document open" }
                val size = nativePageSize(docPtr, page)
                val scale = maxWidth.toFloat() / size.first
                val bitmap = Bitmap.createBitmap(maxWidth, (size.second * scale).toInt(), Bitmap.Config.ARGB_8888)
                nativeRenderRect(docPtr, page, bitmap, scale, 0f, 0f, size.first, size.second, Color.WHITE)
                promise.resolve(encodeBitmap(bitmap))
            } catch (e: Exception) {
                promise.reject("THUMBNAIL_FAILED", e.message, e)
            }
        }
    }

    @ReactMethod
    fun extractText(page: Int, promise: Promise) {
        renderPool.execute {
            try {
                check(docPtr != 0L) { "no document open" }
                promise.resolve(nativeExtractText(docPtr, page))
            } catch (e: Exception) {
                promise.reject("TEXT_FAILED", e.message, e)
            }
        }
    }

    @ReactMethod
    fun searchPage(page: Int, query: String, promise: Promise) {
        renderPool.execute {
            try {
                check(docPtr != 0L) { "no document open" }
                val out = WritableNativeArray()
                for (r in nativeSearchPage(docPtr, page, query)) {
                    out.pushDouble(r)
                }
                promise.resolve(out)
            } catch (e: Exception) {
                promise.reject("SEARCH_FAILED", e.message, e)
            }
        }
    }

    private external fun nativeOpenDocument(path: String): Long
    private external fun nativeCloseDocument(docPtr: Long)
    private external fun nativePageCount(docPtr: Long): Int
    private external fun nativePageSize(docPtr: Long, page: Int): FloatArray
    private external fun nativeRenderRect(
        docPtr: Long,
        page: Int,
        bitmap: Bitmap,
        scale: Float,
        x: Float,
        y: Float,
        width: Float,
        height: Float,
        bgColor: Int,
    )
    private external fun nativeExtractText(docPtr: Long, page: Int): String
    private external fun nativeSearchPage(docPtr: Long, page: Int, query: String): FloatArray

    private fun encodeBitmap(bitmap: Bitmap): String {
        val out = java.io.ByteArrayOutputStream()
        bitmap.compress(Bitmap.CompressFormat.PNG, 0, out)
        bitmap.recycle()
        return android.util.Base64.encodeToString(out.toByteArray(), android.util.Base64.NO_WRAP)
    }
}

private object Arguments {
    fun from(map: Map<String, Any?>): ReadableMap {
        val m = WritableNativeMapCompat()
        for ((k, v) in map) m.put(k, v)
        return m.toReadableMap()
    }
}

private class WritableNativeMapCompat {
    private val map = com.facebook.react.bridge.WritableNativeMap()
    fun put(key: String, value: Any?) {
        when (value) {
            is Int -> map.putInt(key, value)
            is Float -> map.putDouble(key, value.toDouble())
            is Double -> map.putDouble(key, value)
            is Boolean -> map.putBoolean(key, value)
            is String -> map.putString(key, value)
            else -> throw IllegalArgumentException("unsupported type for $key")
        }
    }
    fun toReadableMap(): ReadableMap = map
}
