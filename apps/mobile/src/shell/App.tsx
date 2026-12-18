import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { SafeAreaView, StatusBar, Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { WebView } from 'react-native-webview';
import type { ResolvedTheme } from 'theme-schema';
import { WARM_PAPER } from 'theme-schema';
import { createEngine } from '../features/reader/core/create-engine';
import type { ReaderEngine } from '../domain/reader-engine';
import { loadPosition, savePosition } from '../core/db/reading-state';

const BOOK = {
  id: 'spike-book-1',
  format: 'epub' as const,
  uri: 'file:///data/user/0/com.reader/files/test-book.epub',
};

const THEME: ResolvedTheme = WARM_PAPER;

export default function App() {
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: THEME.colors.bg }}>
      <StatusBar barStyle="dark-content" />
      <ReaderScreen bookId={BOOK.id} uri={BOOK.uri} format={BOOK.format} />
    </SafeAreaView>
  );
}

function ReaderScreen({
  bookId,
  uri,
  format,
}: {
  bookId: string;
  uri: string;
  format: 'epub' | 'pdf';
}) {
  const engine = useMemo(() => createEngine(format), [format]);
  const webviewRef = useRef<WebView>(null);
  const engineRef = useRef<ReaderEngine>(engine);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [status, setStatus] = useState('opening…');

  const persist = useCallback(() => {
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      void savePosition(bookId, engineRef.current.currentLocator());
    }, 500);
  }, [bookId]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const saved = await loadPosition(bookId);
        const info = await engineRef.current.open(uri, {
          theme: THEME,
          initialLocator: saved ?? undefined,
        });
        if (cancelled) return;
        setStatus(info.parseStatus === 'ok' ? '' : `parse: ${info.parseStatus}`);
      } catch (err) {
        setStatus(String((err as Error).message));
      }
    })();
    return () => {
      cancelled = true;
      void engineRef.current.close();
    };
  }, [bookId, uri]);

  useEffect(() => {
    const off = engineRef.current.on('locator-changed', () => persist());
    return off;
  }, [persist]);

  useEffect(() => {
    const off = engineRef.current.on('tap-zone', zone => {
      const e = engineRef.current;
      if (zone === 'right') void e.next();
      else if (zone === 'left') void e.prev();
    });
    return off;
  }, []);

  const swipe = useMemo(
    () =>
      Gesture.Pan()
        .activeOffsetX([-20, 20])
        .onEnd(e => {
          const e2 = engineRef.current;
          if (e.translationX < -40) void e2.next();
          else if (e.translationX > 40) void e2.prev();
        }),
    [],
  );

  if (format === 'pdf') {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <Text>PDF engine: build the PDFium native module first (docs/PHASE-0.md §3).</Text>
      </View>
    );
  }

  return (
    <GestureDetector gesture={swipe}>
      <View style={{ flex: 1, backgroundColor: THEME.colors.bg }}>
        <WebView
          ref={webviewRef}
          source={{ uri: 'file:///android_asset/epub-viewer/index.html' }}
          originWhitelist={['file://', '*']}
          allowFileAccess
          allowUniversalAccessFromFileURLs
          javaScriptEnabled
          domStorageEnabled
          onMessage={event => {
            if (format === 'epub') engine.handleMessage(event.nativeEvent.data);
          }}
          onRenderProcessGone={() => setStatus('renderer crashed')}
        />
        {status !== '' && (
          <View pointerEvents="none" style={{ position: 'absolute', bottom: 8, alignSelf: 'center' }}>
            <Text style={{ color: THEME.colors.muted }}>{status}</Text>
          </View>
        )}
      </View>
    </GestureDetector>
  );
}
