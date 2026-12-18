import EpubEngine from '../epub/EpubEngine';
import PdfEngine from '../pdf/PdfEngine';
import type { ReaderEngine } from '../../../domain/reader-engine';

export type BookFormat = 'epub' | 'pdf';

export function createEngine(format: BookFormat): ReaderEngine {
  switch (format) {
    case 'epub':
      return new EpubEngine();
    case 'pdf':
      return new PdfEngine();
  }
}
