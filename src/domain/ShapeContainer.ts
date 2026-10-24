import type { Shape } from './Shape.ts';

/**
 * Shape 的父节点能力。
 *
 * 使用接口而不是直接依赖 Group，避免领域模型内部出现循环依赖，
 * 也让未来出现其他复合容器时不必修改 Shape。
 */
export interface ShapeContainer {
  readonly id: string;
  readonly children: readonly Shape[];
  append(shape: Shape, index?: number): void;
  remove(shape: Shape): void;
  indexOf(shape: Shape): number;
}
