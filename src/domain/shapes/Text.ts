import { Shape, type AttributeValue } from '../Shape.ts';
import type { ShapeVisitor } from '../ShapeVisitor.ts';

export class Text extends Shape {
  override readonly type = 'text' as const;

  private xValue: number;
  private yValue: number;
  private contentValue: string;

  constructor(id: string, x: number, y: number, content: string) {
    super(id);
    this.xValue = x;
    this.yValue = y;
    this.contentValue = content;
  }

  get x(): number {
    return this.xValue;
  }

  get y(): number {
    return this.yValue;
  }

  get content(): string {
    return this.contentValue;
  }

  override move(dx: number, dy: number): void {
    this.xValue += dx;
    this.yValue += dy;
  }

  override scale(factor: number): void {
    this.assertScaleFactor(factor);
    this.xValue *= factor;
    this.yValue *= factor;
  }

  override get geometry(): Readonly<Record<string, AttributeValue>> {
    return {
      x: this.xValue,
      y: this.yValue,
      text: this.contentValue,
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
      case 'text':
        this.contentValue = String(value);
        return;
      default:
        this.unknownAttribute(name);
    }
  }

  override accept<T>(visitor: ShapeVisitor<T>): T {
    return visitor.visitText(this);
  }
}
