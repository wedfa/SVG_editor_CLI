import type { EditorSession } from '../../application/EditorSession.ts';
import type { CanvasDocument } from '../../domain/CanvasDocument.ts';
import { Group } from '../../domain/Group.ts';
import type { Shape } from '../../domain/Shape.ts';
import type { TreeDecorationContext, TreeDecorator } from '../../kernel/extensions/TreeDecorator.ts';
import type { PluginContext } from '../../kernel/PluginContext.ts';

/**
 * 树标签插件 modified-star：内容与上次保存基线不一致时追加 *。
 *
 * 状态（saved 指纹表与文档根指纹）全部保存在装饰器实例字段里，
 * 不使用模块级变量；基线在 init/read/save 成功时重建。
 */
export class TreeStarPlugin {
  readonly name = 'tree-star';

  activate(context: PluginContext): void {
    context.decorators.register(new ModifiedStarDecorator(context.session));
  }
}

export default new TreeStarPlugin();

class ModifiedStarDecorator implements TreeDecorator {
  readonly name = 'modified-star';

  private readonly saved = new Map<string, string>();
  private savedRoot: string | null = null;

  constructor(session: EditorSession) {
    this.capture(session);
    session.onBaseline(() => this.capture(session));
  }

  decorate(context: TreeDecorationContext): readonly string[] {
    if (context.isRoot) {
      return this.savedRoot === documentFingerprint(context.document) ? [] : ['*'];
    }
    return this.saved.get(context.shape.id) === shapeFingerprint(context.shape) ? [] : ['*'];
  }

  private capture(session: EditorSession): void {
    this.saved.clear();
    if (!session.hasDocument) {
      this.savedRoot = null;
      return;
    }
    const document = session.document;
    this.savedRoot = documentFingerprint(document);
    for (const child of document.root.children) {
      this.walk(child);
    }
  }

  private walk(shape: Shape): void {
    this.saved.set(shape.id, shapeFingerprint(shape));
    if (shape instanceof Group) {
      for (const child of shape.children) {
        this.walk(child);
      }
    }
  }
}

function shapeFingerprint(shape: Shape): string {
  return JSON.stringify([
    shape.type,
    Object.entries(shape.attributes),
    Object.entries(shape.pluginAttributes),
  ]);
}

function documentFingerprint(document: CanvasDocument): string {
  return `${document.width}x${document.height}|${treeFingerprint(document.root)}`;
}

function treeFingerprint(shape: Shape): string {
  const own = shapeFingerprint(shape);
  if (!(shape instanceof Group)) return own;
  return `${own}(${shape.children.map(treeFingerprint).join(',')})`;
}
