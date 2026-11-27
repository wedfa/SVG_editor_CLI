import type { CanvasDocument } from '../../domain/CanvasDocument.ts';
import type { Shape } from '../../domain/Shape.ts';

/** 渲染一行树时交给插件的只读上下文。 */
export interface TreeDecorationContext {
  readonly document: CanvasDocument;
  readonly shape: Shape;
  /** 是否为文档根行（svg (WxH)）。 */
  readonly isRoot: boolean;
}

/**
 * 扩展点 3：树行尾标签。
 *
 * 渲染器只负责把各行标签按注册顺序拼接；具体语义（dirty、类型标注）
 * 由插件实例自己维护，内核不感知任何标签名。
 */
export interface TreeDecorator {
  readonly name: string;
  decorate(context: TreeDecorationContext): readonly string[];
}
