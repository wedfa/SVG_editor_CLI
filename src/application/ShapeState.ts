import { Group } from '../domain/Group.ts';
import { STYLE_ATTRIBUTES, type Shape, type AttributeValue } from '../domain/Shape.ts';

export interface ShapeState {
  readonly shape: Shape;
  readonly attributes: Readonly<Record<string, AttributeValue>>;
}

/** 捕获整棵子树的属性，供需要严格恢复旧值的命令使用。 */
export function captureShapeState(root: Shape): ShapeState[] {
  const states: ShapeState[] = [];
  const walk = (shape: Shape): void => {
    states.push({ shape, attributes: { ...shape.attributes } });
    if (shape instanceof Group) {
      for (const child of shape.children) {
        walk(child);
      }
    }
  };
  walk(root);
  return states;
}

/** 依据捕获顺序恢复；属性名全部走 Shape.setAttribute 的多态入口。 */
export function restoreShapeState(states: readonly ShapeState[]): void {
  for (const state of states) {
    for (const [name, value] of Object.entries(state.attributes)) {
      if (name === 'id') {
        continue;
      }
      state.shape.setAttribute(name, value);
    }
    for (const styleName of STYLE_ATTRIBUTES) {
      if (!(styleName in state.attributes)) {
        state.shape.removeStyle(styleName);
      }
    }
  }
}
