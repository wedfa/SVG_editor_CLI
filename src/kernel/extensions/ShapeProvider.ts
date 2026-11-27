import type { Shape } from '../../domain/Shape.ts';

/**
 * 读回时看到的 XML 元素视图。
 *
 * 只暴露内核与插件都能理解的抽象（标签名、属性、文本），
 * 不把 fast-xml-parser 的节点结构泄漏到扩展点里。
 */
export interface ShapeElement {
  /** 去掉命名空间前缀后的本地名，例如 rect、g。 */
  readonly tagName: string;
  readonly attributes: Readonly<Record<string, string>>;
  /** 元素的直接文本内容（已 trim），叶子图形按需使用。 */
  readonly text: string;
}

/**
 * 扩展点 1：一种图形类型。
 *
 * 内核只通过本接口创建与读回图形；新增图形类型时不需要修改内核、
 * 命令分发器或 SVG 读写器。
 */
export interface ShapeProvider {
  /** 注册名，也是 create 命令里的 <type>。 */
  readonly type: string;
  /** 序列化后使用的 XML 标签名。 */
  readonly xmlTag: string;
  /** 是否为容器（读回时需要先递归解析子元素）。 */
  readonly container?: boolean;
  /** 认领一个 XML 元素；缺省时按 xmlTag 精确匹配。 */
  claimsElement?(element: ShapeElement): boolean;
  /** 由 create 命令的参数创建新图形。 */
  create(id: string, args: readonly string[]): Shape;
  /** 由 XML 元素恢复图形；children 已按文档顺序解析完成。 */
  restore(element: ShapeElement, id: string, children: readonly Shape[]): Shape;
}
