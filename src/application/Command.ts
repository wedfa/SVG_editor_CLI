export interface CommandResult {
  readonly message: string;
  /** 读入外部 SVG 等场景的非致命提示，由 CLI 逐行输出。 */
  readonly warnings?: readonly string[];
}

/**
 * Command 模式：CLI 只负责把一行文本变成 Command，不直接修改模型。
 * 每个命令自己保存撤销所需的上下文，CommandManager 只关心栈和生命周期。
 */
export interface CommandBase {
  readonly name: string;
  execute(): CommandResult;
}

/** 可撤销的编辑命令。 */
export interface EditCommand extends CommandBase {
  readonly kind: 'edit';
  undo(): CommandResult;
}

/** 文档类命令（init/read/save/canvas）：成功后历史被清空并暂时锁定。 */
export interface DocumentCommand extends CommandBase {
  readonly kind: 'io';
}

export type Command = EditCommand | DocumentCommand;
