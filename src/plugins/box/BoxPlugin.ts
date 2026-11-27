import { Group } from '../../domain/Group.ts';
import { Rect } from '../../domain/shapes/Rect.ts';
import { Text } from '../../domain/shapes/Text.ts';
import type { Shape } from '../../domain/Shape.ts';
import type { PluginContext } from '../../kernel/PluginContext.ts';
import type { ShapeElement, ShapeProvider } from '../../kernel/extensions/ShapeProvider.ts';
import type { TreeDecorationContext, TreeDecorator } from '../../kernel/extensions/TreeDecorator.ts';
import { SvgEditorError } from '../../shared/errors.ts';
import { attributeNumber, expectArgumentCount, numberArgument } from '../support/createArguments.ts';

/**
 * 图形插件 box：容器，内部固定包含一个矩形与一个文本。
 *
 * 它是 ShapeProvider 扩展点的验证实现：内核没有 box、data-kind、
 * 子部件 id 派生规则或读回降级相关的任何分支。
 */
export class BoxPlugin {
  readonly name = 'box';

  activate(context: PluginContext): void {
    context.shapes.register(new BoxShapeProvider());
    context.decorators.register(new BoxTreeDecorator());
  }
}

export default new BoxPlugin();

class BoxTreeDecorator implements TreeDecorator {
  readonly name = 'box-type-label';

  decorate(context: TreeDecorationContext): readonly string[] {
    return context.shape.pluginAttributes['data-kind'] === 'box' ? ['(box)'] : [];
  }
}

class BoxShapeProvider implements ShapeProvider {
  readonly type = 'box';
  readonly xmlTag = 'g';
  readonly container = true;

  /** 只认领带 data-kind="box" 的 <g>，普通的 <g> 仍归内置分组插件。 */
  claimsElement(element: ShapeElement): boolean {
    return element.tagName === 'g' && element.attributes['data-kind'] === 'box';
  }

  create(id: string, args: readonly string[]): Shape {
    expectArgumentCount('box <id> <x> <y> <w> <h> "label"', args, 5, 5);
    const x = numberArgument(args, 0, 'x');
    const y = numberArgument(args, 1, 'y');
    const width = numberArgument(args, 2, 'width');
    const height = numberArgument(args, 3, 'height');
    const label = args[4] ?? '';

    const box = new Group(id);
    box.setPluginAttribute('data-kind', 'box');
    box.append(new Rect(`${id}-rect`, x, y, width, height));
    box.append(new Text(`${id}-label`, x + width / 2, y + height / 2, label));
    return box;
  }

  /**
   * 读回：已安装插件时必须是「一个 rect + 一个 text」，否则整体拒绝，
   * 不生成不完整的 box 对象（读入失败时文档保持原样）。
   */
  restore(_element: ShapeElement, id: string, children: readonly Shape[]): Shape {
    const rects = children.filter((child) => child.type === 'rect');
    const texts = children.filter((child) => child.type === 'text');
    if (children.length !== 2 || rects.length !== 1 || texts.length !== 1) {
      throw new SvgEditorError(
        'invalid-box',
        `invalid box: ${id} (expect exactly one rect and one text)`,
      );
    }
    const box = new Group(id);
    box.setPluginAttribute('data-kind', 'box');
    for (const child of children) box.append(child);
    return box;
  }
}
