/** 目录访问端口（Adapter 模式的 Target）：插件只依赖这个接口。 */
export type DirectoryEntryKind = 'directory' | 'file';

export interface DirectoryEntry {
  readonly name: string;
  readonly kind: DirectoryEntryKind;
}

export interface DirectoryLister {
  /** 列出目录的直接子项（包含隐藏项，不包含 . 与 ..）；失败时抛错。 */
  list(directoryPath: string): readonly DirectoryEntry[];
}
