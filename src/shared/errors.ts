/**
 * 领域层唯一的错误出口。
 *
 * 命令层和 CLI 只依赖错误码/消息，不依赖具体实现细节；
 * 这样后续把错误映射成 `error: ...` 输出时不需要改领域类。
 */
export class SvgEditorError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = 'SvgEditorError';
    this.code = code;
  }
}

export class DuplicateIdError extends SvgEditorError {
  constructor(id: string) {
    super('duplicate-id', `id already exists: ${id}`);
    this.name = 'DuplicateIdError';
  }
}

export class MissingShapeError extends SvgEditorError {
  constructor(id: string) {
    super('missing-shape', `no such shape: ${id}`);
    this.name = 'MissingShapeError';
  }
}

export class HistoryError extends SvgEditorError {
  constructor(message: string) {
    super('history', message);
    this.name = 'HistoryError';
  }
}
