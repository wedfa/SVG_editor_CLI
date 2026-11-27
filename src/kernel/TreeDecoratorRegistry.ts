import type { TreeDecorator } from './extensions/TreeDecorator.ts';
import { SvgEditorError } from '../shared/errors.ts';

/**
 * 树标签注册表：扩展点 3 的调用入口。
 *
 * 注册顺序即同一行多个标签的拼接顺序；重复名字被拒绝。
 */
export class TreeDecoratorRegistry {
  private readonly decoratorList: TreeDecorator[] = [];
  private readonly byName = new Map<string, TreeDecorator>();

  register(decorator: TreeDecorator): void {
    if (this.byName.has(decorator.name)) {
      throw new SvgEditorError(
        'duplicate-tree-decorator',
        `tree decorator already registered: ${decorator.name}`,
      );
    }
    this.byName.set(decorator.name, decorator);
    this.decoratorList.push(decorator);
  }

  has(name: string): boolean {
    return this.byName.has(name);
  }

  names(): readonly string[] {
    return [...this.byName.keys()];
  }

  all(): readonly TreeDecorator[] {
    return this.decoratorList;
  }

  snapshot(): readonly TreeDecorator[] {
    return [...this.decoratorList];
  }

  restore(snapshot: readonly TreeDecorator[]): void {
    this.decoratorList.length = 0;
    this.byName.clear();
    for (const decorator of snapshot) {
      this.register(decorator);
    }
  }
}
