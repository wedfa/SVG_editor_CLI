import { CanvasDocument } from '../domain/CanvasDocument.ts';
import { CommandManager } from './CommandManager.ts';
import { SvgEditorError } from '../shared/errors.ts';

/**
 * 一次 CLI 会话：持有当前文档与历史栈。
 *
 * 除文档本身外，还提供“已保存基线”的通知：新建/读入/保存成功后
 * 递增 savedRevision 并通知订阅者，供树标签等扩展跟踪脏状态。
 */
export class EditorSession {
  private documentValue: CanvasDocument | null = null;
  private readonly historyValue = new CommandManager();
  private savedRevisionValue = 0;
  private readonly baselineListeners = new Set<() => void>();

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

  /** 基线版本号：新建/读入/保存各递增一次。 */
  get savedRevision(): number {
    return this.savedRevisionValue;
  }

  /** 订阅“文档成为干净基线”的事件；返回取消订阅函数。 */
  onBaseline(listener: () => void): () => void {
    this.baselineListeners.add(listener);
    return () => {
      this.baselineListeners.delete(listener);
    };
  }

  openDocument(document: CanvasDocument): void {
    this.documentValue = document;
    this.historyValue.clear();
    this.emitBaseline();
  }

  /** save 成功后调用：当前内容成为新的已保存基线。 */
  markSaved(): void {
    this.emitBaseline();
  }

  private emitBaseline(): void {
    this.savedRevisionValue += 1;
    for (const listener of this.baselineListeners) {
      listener();
    }
  }
}
