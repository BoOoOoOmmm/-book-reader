import { TurboModuleRegistry } from 'react-native';
import type { TurboModule } from 'react-native';

export interface Spec extends TurboModule {
  open(path: string): Promise<{
    pageCount: number;
    firstPageWidth: number;
    firstPageHeight: number;
    hasTextLayer: boolean;
  }>;
  close(): Promise<void>;
  pageSize(page: number): Promise<{ width: number; height: number }>;
  renderTile(
    page: number,
    scale: number,
    x: number,
    y: number,
    width: number,
    height: number,
  ): Promise<string>;
  renderPageThumbnail(page: number, maxWidth: number): Promise<string>;
  extractText(page: number): Promise<string>;
  searchPage(page: number, query: string): Promise<number[]>;
}
export default TurboModuleRegistry.getEnforcing<Spec>('Pdfium');
