import type { Shape } from '../../domain/Shape.ts';

/**
 * 扩展点 4：某个属性在某类图形上的领域语义。
 *
 * 内核在 set 流程里先查处理器：命中则由处理器决定怎么改（可以改子部件），
 * 未命中才回落到 Phase 1 的白名单规则。处理器只能使用图形的公开 API，
 * 不得依赖内核或宿主的内部实现。
 */
export interface AttributeHandler {
  /** 稳定注册名（与 contributes.attributes 对应）。 */
  readonly name: string;
  /** 判断是否负责该图形与属性；此方法不得修改文档。 */
  handles(shape: Shape, attr: string): boolean;
  /** 执行修改；抛错时由内核负责回滚。 */
  apply(shape: Shape, attr: string, value: string): void;
}
