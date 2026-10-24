import type { CommandResult, EditCommand } from '../Command.ts';
import type { CanvasDocument } from '../../domain/CanvasDocument.ts';
import { Group } from '../../domain/Group.ts';
import type { Shape } from '../../domain/Shape.ts';
import type { ShapeContainer } from '../../domain/ShapeContainer.ts';
import { DuplicateIdError, HistoryError, SvgEditorError } from '../../shared/errors.ts';

interface ShapeOrigin {
  readonly shape: Shape;
  readonly parent: ShapeContainer;
  readonly index: number;
}

/**
 * 把已存在的图形收编进一个新 Group。
 *
 * 一次 group 是一个 undo 单元：撤销时必须把每个图形放回原父容器和原下标，
 * 然后删除新容器；重做则复用同一个 Group 对象并重新挂载。
 */
export class GroupShapesCommand implements EditCommand {
  readonly kind = 'edit' as const;
  readonly name = 'group';

  private readonly document: CanvasDocument;
  private readonly newGroupId: string;
  private readonly shapeIds: readonly string[];

  private group: Group | null = null;
  private parent: ShapeContainer | null = null;
  private insertIndex = -1;
  private origins: ShapeOrigin[] = [];

  constructor(document: CanvasDocument, newGroupId: string, shapeIds: readonly string[]) {
    this.document = document;
    this.newGroupId = newGroupId;
    this.shapeIds = shapeIds;
  }

  execute(): CommandResult {
    if (this.group === null) {
      this.prepare();
    }

    const group = this.group;
    const parent = this.parent;
    if (group === null || parent === null) {
      throw new HistoryError('cannot group: command has no prepared container');
    }

    parent.append(group, this.insertIndex);
    this.document.register(group);

    for (const origin of this.origins) {
      group.append(origin.shape);
    }

    return {
      message: `g#${group.id} created with ${this.origins.length} children`,
    };
  }

  undo(): CommandResult {
    const group = this.group;
    const parent = this.parent;
    if (group === null || parent === null) {
      throw new HistoryError('cannot undo group: no saved container');
    }

    // 先把新容器摘出父级，否则它占据的下标会让恢复后的兄弟顺序偏移。
    parent.remove(group);

    for (const origin of this.origins) {
      if (origin.shape.parent !== group) {
        throw new HistoryError(`cannot undo group: ${origin.shape.id} has moved`);
      }
      group.remove(origin.shape);
      origin.parent.append(origin.shape, origin.index);
    }

    this.document.unregister(group);
    return { message: `g#${group.id} grouping undone` };
  }

  private prepare(): void {
    if (this.shapeIds.length === 0) {
      throw new SvgEditorError('group-empty', 'group requires at least one shape');
    }
    if (this.document.hasShape(this.newGroupId)) {
      throw new DuplicateIdError(this.newGroupId);
    }

    const unique = new Set(this.shapeIds);
    if (unique.size !== this.shapeIds.length) {
      throw new SvgEditorError('group-duplicate', 'group contains the same shape more than once');
    }

    const shapes = this.shapeIds.map((id) => this.document.getShape(id));

    for (const candidate of shapes) {
      if (candidate instanceof Group) {
        for (const other of shapes) {
          if (candidate !== other && candidate.contains(other)) {
            throw new SvgEditorError(
              'group-descendant',
              `cannot group a container into its own descendant: ${candidate.id}`,
            );
          }
        }
      }
    }

    const first = shapes[0];
    if (first === undefined || first.parent === null) {
      throw new HistoryError('cannot group shapes without a parent');
    }

    this.parent = first.parent;
    this.insertIndex = first.parent.indexOf(first);
    this.origins = shapes.map((shape) => {
      const parent = shape.parent;
      if (parent === null) {
        throw new HistoryError(`cannot group detached shape: ${shape.id}`);
      }
      return { shape, parent, index: parent.indexOf(shape) };
    });
    this.group = new Group(this.newGroupId);
  }
}
