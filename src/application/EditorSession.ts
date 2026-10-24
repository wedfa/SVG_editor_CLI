import { CanvasDocument } from '../domain/CanvasDocument.ts';
import { CommandManager } from './CommandManager.ts';
import { SvgEditorError } from '../shared/errors.ts';

/**
 * 一次 CLI 会话：持有当前文档与历史栈。
 *
 * presentation 层不直接 new 命令，而由后续的 CommandParser/Dispatcher
 * 通过这个会话取得文档；这样读入新文档时历史边界只有一个入口。
 */
export class EditorSession {
  private documentValue: CanvasDocument | null = null;
  private readonly historyValue = new CommandManager();

  get document(): CanvasDocument {
    if (this.documentValue === null) {
      throw new SvgEditorError('no-document', "no document. use 'init' or 'read' first");
    }
    return this.documentValue;
  }

  get hasDocument(): boolean {
    return this.documentValue !== null;
  }

  get history(): CommandManager {
    return this.historyValue;
  }

  openDocument(document: CanvasDocument): void {
    this.documentValue = document;
    this.historyValue.clear();
  }
}
