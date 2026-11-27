import { Group } from '../../domain/Group.ts';
import type { Shape } from '../../domain/Shape.ts';
import type { AttributeHandler } from '../../kernel/extensions/AttributeHandler.ts';
import type { PluginContext } from '../../kernel/PluginContext.ts';
import { SvgEditorError } from '../../shared/errors.ts';

/**
 * box 的属性语义插件：fill 改内部矩形，label 改内部文本。
 *
 * 只通过公开 API（Group.children / Shape.setAttribute）操作，
 * 内核没有 box、fill、label 的任何分支。
 */
export class BoxAttributePlugin {
  readonly name = 'box-attributes';

  activate(context: PluginContext): void {
    context.attributes.register(new BoxAttributeHandler());
  }
}

export default new BoxAttributePlugin();

class BoxAttributeHandler implements AttributeHandler {
  readonly name = 'box-attributes';

  handles(shape: Shape, attr: string): boolean {
    return (
      shape.pluginAttributes['data-kind'] === 'box' && (attr === 'fill' || attr === 'label')
    );
  }

  apply(shape: Shape, attr: string, value: string): void {
    if (!(shape instanceof Group)) {
      throw new SvgEditorError('invalid-box', `invalid box: ${shape.id}`);
    }
    const rect = shape.children.find((child) => child.id === `${shape.id}-rect`);
    const text = shape.children.find((child) => child.id === `${shape.id}-label`);
    if (rect === undefined || text === undefined) {
      throw new SvgEditorError('invalid-box', `invalid box: ${shape.id} (missing parts)`);
    }

    if (attr === 'fill') {
      rect.setAttribute('fill', value);
      return;
    }
    text.setAttribute('text', value);
  }
}
