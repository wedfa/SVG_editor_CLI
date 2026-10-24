import type { CanvasDocument } from '../../domain/CanvasDocument.ts';

/**
 * application 层依赖的写出端口。
 * 路径与文件系统的细节由 infrastructure 实现。
 */
export interface DocumentWriter {
  write(document: CanvasDocument, path: string): void;
}
