cmake_minimum_required(VERSION 3.22)
project(pdfiumjni)

set(PDFIUM_DIR ${CMAKE_CURRENT_SOURCE_DIR}/prebuilt/${ANDROID_ABI})
set(PDFIUM_INCLUDE_DIR ${CMAKE_CURRENT_SOURCE_DIR}/prebuilt/include)

add_library(pdfium SHARED IMPORTED)
set_target_properties(pdfium PROPERTIES IMPORTED_LOCATION
    ${PDFIUM_DIR}/libpdfium.so)

add_library(pdfiumjni SHARED pdfium_jni.cpp)

target_include_directories(pdfiumjni PRIVATE ${PDFIUM_INCLUDE_DIR})
target_link_libraries(pdfiumjni pdfium android log jnigraphics)
