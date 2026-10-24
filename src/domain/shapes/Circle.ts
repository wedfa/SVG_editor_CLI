import { Shape, type AttributeValue } from '../Shape.ts';
import type { ShapeVisitor } from '../ShapeVisitor.ts';

export class Circle extends Shape {
  override readonly type = 'circle' as const;

  private cxValue: number;
  private cyValue: number;
  private radiusValue: number;

  constructor(id: string, cx: number, cy: number, r: number) {
    super(id);
    this.cxValue = cx;
    this.cyValue = cy;
    this.radiusValue = r;
  }

  get cx(): number {
    return this.cxValue;
  }

  get cy(): number {
    return this.cyValue;
  }

  get r(): number {
    return this.radiusValue;
  }

  override move(dx: number, dy: number): void {
    this.cxValue += dx;
    this.cyValue += dy;
  }

  override scale(factor: number): void {
    this.assertScaleFactor(factor);
    this.cxValue *= factor;
    this.cyValue *= factor;
    this.radiusValue *= factor;
  }

  override get geometry(): Readonly<Record<string, AttributeValue>> {
    return {
      cx: this.cxValue,
      cy: this.cyValue,
      r: this.radiusValue,
    };
  }

  override setGeometryAttribute(name: string, value: AttributeValue): void {
    switch (name) {
      case 'cx':
        this.cxValue = this.readNumber(value, name);
        return;
      case 'cy':
        this.cyValue = this.readNumber(value, name);
        return;
      case 'r':
        this.radiusValue = this.readNumber(value, name);
        return;
      default:
        this.unknownAttribute(name);
    }
  }

  override accept<T>(visitor: ShapeVisitor<T>): T {
    return visitor.visitCircle(this);
  }
}
