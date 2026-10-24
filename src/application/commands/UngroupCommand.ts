import type { CommandResult, EditCommand } from '../Command.ts';
import type { CanvasDocument } from '../../domain/CanvasDocument.ts';
import { Group } from '../../domain/Group.ts';
import type { Shape } from '../../domain/Shape.ts';
import type { ShapeContainer } from '../../domain/ShapeContainer.ts';
import { HistoryError, SvgEditorError } from '../../shared/errors.ts';

/**
 * 解散组：子节点按原顺序提升到父容器中组原来的位置。
 * 根级组不允许 ungroup（与实验约定一致）。
 */
export class UngroupCommand implements EditCommand {
  readonly kind = 'edit' as const;
  readonly name = 'ungroup';

  private readonly document: CanvasDocument;
  private readonly group: Group;
  private parent: ShapeContainer | null = null;
  private index = -1;
  private children: Shape[] = [];

  constructor(document: CanvasDocument, group: Group) {
    this.document = document;
    this.group = group;
  }

  execute(): CommandResult {
    if (this.children.length === 0) {
      this.captureLocation();
      this.children = [...this.group.children];
    }

    const parent = this.parent;
    if (parent === null) {
      throw new HistoryError('cannot ungroup: group has no parent');
    }
    if (parent === this.document.root) {
      throw new SvgEditorError(
        'ungroup-root',
        `cannot ungroup top-level container: ${this.group.id}`,
      );
    }

    parent.remove(this.group);
    this.document.unregister(this.group);

    for (let index = 0; index < this.children.length; index += 1) {
      const child = this.children[index];
      if (child === undefined) {
        continue;
      }
      parent.append(child, this.index + index);
      this.document.register(child);
    }

    return { message: `g#${this.group.id} ungrouped (${this.children.length} children)` };
  }

  undo(): CommandResult {
    const parent = this.parent;
    if (parent === null) {
      throw new HistoryError('cannot undo ungroup: no saved parent');
    }

    for (const child of this.children) {
      parent.remove(child);
      this.document.unregister(child);
    }

    parent.append(this.group, this.index);
    for (const child of this.children) {
      this.group.append(child);
    }
    this.document.register(this.group);

    return { message: `g#${this.group.id} regrouped (${this.children.length} children)` };
  }

  private captureLocation(): void {
    const parent = this.group.parent;
    if (parent === null) {
      throw new HistoryError(`cannot ungroup root group: ${this.group.id}`);
    }
    this.parent = parent;
    this.index = parent.indexOf(this.group);
  }
}
