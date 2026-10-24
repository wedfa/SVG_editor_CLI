import { Group } from './Group.ts';
import type { Shape } from './Shape.ts';
import { ShapeIndex } from './ShapeIndex.ts';
import { MissingShapeError, SvgEditorError } from '../shared/errors.ts';

/**
 * 当前文档：画布尺寸 + 根容器 + id 索引 + 来源路径。
 *
 * 根容器不是普通图形，命令不能删除/替换它；它只作为 Composite 的根。
 * 把读入路径放在文档里，save 无参数时才有可靠的默认目标。
 */
export class CanvasDocument {
  private readonly rootContainer: Group;
  private readonly shapeIndex = new ShapeIndex();
  private widthValue: number;
  private heightValue: number;
  private sourcePathValue: string | null = null;

  constructor(width = 800, height = 600) {
    this.widthValue = this.validateDimension(width, 'width');
    this.heightValue = this.validateDimension(height, 'height');
    this.rootContainer = new Group('svg');
    this.shapeIndex.add(this.rootContainer);
  }

  get width(): number {
    return this.widthValue;
  }

  get height(): number {
    return this.heightValue;
  }

  get root(): Group {
    return this.rootContainer;
  }

  get index(): ShapeIndex {
    return this.shapeIndex;
  }

  get sourcePath(): string | null {
    return this.sourcePathValue;
  }

  resize(width: number, height: number): void {
    this.widthValue = this.validateDimension(width, 'width');
    this.heightValue = this.validateDimension(height, 'height');
  }

  setSourcePath(path: string | null): void {
    this.sourcePathValue = path;
  }

  register(shape: Shape): void {
    this.shapeIndex.add(shape);
  }

  unregister(shape: Shape): void {
    this.shapeIndex.remove(shape);
  }

  getShape(id: string): Shape {
    const shape = this.shapeIndex.get(id);
    if (shape === undefined) {
      throw new MissingShapeError(id);
    }
    return shape;
  }

  hasShape(id: string): boolean {
    return this.shapeIndex.has(id);
  }

  private validateDimension(value: number, name: string): number {
    if (!Number.isFinite(value) || value <= 0) {
      throw new SvgEditorError('invalid-canvas', `${name} must be a positive number`);
    }
    return value;
  }
}
