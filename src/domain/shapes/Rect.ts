import { Shape, type AttributeValue } from '../Shape.ts';
import type { ShapeVisitor } from '../ShapeVisitor.ts';

export class Rect extends Shape {
  override readonly type = 'rect' as const;

  private xValue: number;
  private yValue: number;
  private widthValue: number;
  private heightValue: number;

  constructor(id: string, x: number, y: number, width: number, height: number) {
    super(id);
    this.xValue = x;
    this.yValue = y;
    this.widthValue = width;
    this.heightValue = height;
  }

  get x(): number {
    return this.xValue;
  }

  get y(): number {
    return this.yValue;
  }

  get width(): number {
    return this.widthValue;
  }

  get height(): number {
    return this.heightValue;
  }

  override move(dx: number, dy: number): void {
    this.xValue += dx;
    this.yValue += dy;
  }

  override scale(factor: number): void {
    this.assertScaleFactor(factor);
    this.xValue *= factor;
    this.yValue *= factor;
    this.widthValue *= factor;
    this.heightValue *= factor;
  }

  override get geometry(): Readonly<Record<string, AttributeValue>> {
    return {
      x: this.xValue,
      y: this.yValue,
      width: this.widthValue,
      height: this.heightValue,
    };
  }

  override setGeometryAttribute(name: string, value: AttributeValue): void {
    switch (name) {
      case 'x':
        this.xValue = this.readNumber(value, name);
        return;
      case 'y':
        this.yValue = this.readNumber(value, name);
        return;
      case 'width':
        this.widthValue = this.readNumber(value, name);
        return;
      case 'height':
        this.heightValue = this.readNumber(value, name);
        return;
      default:
        this.unknownAttribute(name);
    }
  }

  override accept<T>(visitor: ShapeVisitor<T>): T {
    return visitor.visitRect(this);
  }
}
