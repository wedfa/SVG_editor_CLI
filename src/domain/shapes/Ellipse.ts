import { Shape, type AttributeValue } from '../Shape.ts';
import type { ShapeVisitor } from '../ShapeVisitor.ts';

export class Ellipse extends Shape {
  override readonly type = 'ellipse' as const;

  private cxValue: number;
  private cyValue: number;
  private rxValue: number;
  private ryValue: number;

  constructor(id: string, cx: number, cy: number, rx: number, ry: number) {
    super(id);
    this.cxValue = cx;
    this.cyValue = cy;
    this.rxValue = rx;
    this.ryValue = ry;
  }

  get cx(): number {
    return this.cxValue;
  }

  get cy(): number {
    return this.cyValue;
  }

  get rx(): number {
    return this.rxValue;
  }

  get ry(): number {
    return this.ryValue;
  }

  override move(dx: number, dy: number): void {
    this.cxValue += dx;
    this.cyValue += dy;
  }

  override scale(factor: number): void {
    this.assertScaleFactor(factor);
    this.cxValue *= factor;
    this.cyValue *= factor;
    this.rxValue *= factor;
    this.ryValue *= factor;
  }

  override get geometry(): Readonly<Record<string, AttributeValue>> {
    return {
      cx: this.cxValue,
      cy: this.cyValue,
      rx: this.rxValue,
      ry: this.ryValue,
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
      case 'rx':
        this.rxValue = this.readNumber(value, name);
        return;
      case 'ry':
        this.ryValue = this.readNumber(value, name);
        return;
      default:
        this.unknownAttribute(name);
    }
  }

  override accept<T>(visitor: ShapeVisitor<T>): T {
    return visitor.visitEllipse(this);
  }
}
