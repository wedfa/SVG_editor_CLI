import type { CommandResult, DocumentCommand } from '../Command.ts';
import type { EditorSession } from '../EditorSession.ts';
import { CanvasDocument } from '../../domain/CanvasDocument.ts';

/** init：创建空白文档，历史由 CommandManager 清空并锁定。 */
export class InitCanvasCommand implements DocumentCommand {
  readonly kind = 'io' as const;
  readonly name = 'init';

  private readonly session: EditorSession;
  private readonly width: number;
  private readonly height: number;

  constructor(session: EditorSession, width: number, height: number) {
    this.session = session;
    this.width = width;
    this.height = height;
  }

  execute(): CommandResult {
    const document = new CanvasDocument(this.width, this.height);
    this.session.openDocument(document);
    return { message: `canvas ${this.width}x${this.height} created` };
  }
}
