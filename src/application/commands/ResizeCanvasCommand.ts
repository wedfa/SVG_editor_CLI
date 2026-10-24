import type { CommandResult, DocumentCommand } from '../Command.ts';
import type { CanvasDocument } from '../../domain/CanvasDocument.ts';

/** canvas 带参数：修改画布尺寸，并使后续 undo/redo 暂时不可用。 */
export class ResizeCanvasCommand implements DocumentCommand {
  readonly kind = 'io' as const;
  readonly name = 'canvas';

  private readonly document: CanvasDocument;
  private readonly width: number;
  private readonly height: number;

  constructor(document: CanvasDocument, width: number, height: number) {
    this.document = document;
    this.width = width;
    this.height = height;
  }

  execute(): CommandResult {
    this.document.resize(this.width, this.height);
    return { message: `canvas ${this.width}x${this.height} resized` };
  }
}
