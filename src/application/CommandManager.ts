import type { Command, CommandResult, EditCommand } from './Command.ts';
import { HistoryError } from '../shared/errors.ts';

/**
 * Command 模式的 Invoker：负责执行、撤销、重做以及历史边界。
 *
 * 栈中只保存 EditCommand；文档命令执行成功后清空历史并锁定，
 * 直到下一条编辑命令成功执行才重新解禁（符合 4.3 的 undo 粒度约定）。
 */
export class CommandManager {
  private readonly undoStack: EditCommand[] = [];
  private readonly redoStack: EditCommand[] = [];
  private lockedAfterIo = false;

  get canUndo(): boolean {
    return !this.lockedAfterIo && this.undoStack.length > 0;
  }

  get canRedo(): boolean {
    return !this.lockedAfterIo && this.redoStack.length > 0;
  }

  get historyLocked(): boolean {
    return this.lockedAfterIo;
  }

  execute(command: Command): CommandResult {
    const result = command.execute();

    if (command.kind === 'io') {
      this.undoStack.length = 0;
      this.redoStack.length = 0;
      this.lockedAfterIo = true;
      return result;
    }

    this.undoStack.push(command);
    this.redoStack.length = 0;
    this.lockedAfterIo = false;
    return result;
  }

  undo(): CommandResult {
    this.assertUnlocked('undo');
    const command = this.undoStack.at(-1);
    if (command === undefined) {
      throw new HistoryError('nothing to undo');
    }

    const result = command.undo();
    this.undoStack.pop();
    this.redoStack.push(command);
    return result;
  }

  redo(): CommandResult {
    this.assertUnlocked('redo');
    const command = this.redoStack.at(-1);
    if (command === undefined) {
      throw new HistoryError('nothing to redo');
    }

    const result = command.execute();
    this.redoStack.pop();
    this.undoStack.push(command);
    return result;
  }

  clear(): void {
    this.undoStack.length = 0;
    this.redoStack.length = 0;
    this.lockedAfterIo = false;
  }

  private assertUnlocked(operation: 'undo' | 'redo'): void {
    if (this.lockedAfterIo) {
      throw new HistoryError(`${operation} not allowed after io command`);
    }
  }
}
