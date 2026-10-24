import type { CanvasDocument } from '../../domain/CanvasDocument.ts';

export interface DocumentReadResult {
  readonly document: CanvasDocument;
  readonly warnings: readonly string[];
}

/**
 * application 层依赖的读入端口。
 * 具体 XML 实现位于 infrastructure；命令层因此不依赖 fast-xml-parser。
 */
export interface DocumentReader {
  read(path: string): DocumentReadResult;
}
