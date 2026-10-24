import { Shape, type AttributeValue } from '../Shape.ts';
import type { ShapeVisitor } from '../ShapeVisitor.ts';

export class Line extends Shape {
  override readonly type = 'line' as const;

  private x1Value: number;
  private y1Value: number;
  private x2Value: number;
  private y2Value: number;

  constructor(id: string, x1: number, y1: number, x2: number, y2: number) {
    super(id);
    this.x1Value = x1;
    this.y1Value = y1;
    this.x2Value = x2;
    this.y2Value = y2;
  }

  get x1(): number {
    return this.x1Value;
  }

  get y1(): number {
    return this.y1Value;
  }

  get x2(): number {
    return this.x2Value;
  }

  get y2(): number {
    return this.y2Value;
  }

  override move(dx: number, dy: number): void {
    this.x1Value += dx;
    this.y1Value += dy;
    this.x2Value += dx;
    this.y2Value += dy;
  }

  override scale(factor: number): void {
    this.assertScaleFactor(factor);
    this.x1Value *= factor;
    this.y1Value *= factor;
    this.x2Value *= factor;
    this.y2Value *= factor;
  }

  override get geometry(): Readonly<Record<string, AttributeValue>> {
    return {
      x1: this.x1Value,
      y1: this.y1Value,
      x2: this.x2Value,
      y2: this.y2Value,
    };
  }

  override setGeometryAttribute(name: string, value: AttributeValue): void {
    switch (name) {
      case 'x1':
        this.x1Value = this.readNumber(value, name);
        return;
      case 'y1':
        this.y1Value = this.readNumber(value, name);
        return;
      case 'x2':
        this.x2Value = this.readNumber(value, name);
        return;
      case 'y2':
        this.y2Value = this.readNumber(value, name);
        return;
      default:
        this.unknownAttribute(name);
    }
  }

  override accept<T>(visitor: ShapeVisitor<T>): T {
    return visitor.visitLine(this);
  }
}
