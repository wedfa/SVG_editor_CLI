import type { ShapeVisitor } from './ShapeVisitor.ts';
import type { ShapeContainer } from './ShapeContainer.ts';
import { SvgEditorError } from '../shared/errors.ts';

export type ShapeType = 'rect' | 'circle' | 'ellipse' | 'line' | 'text' | 'g';
export type AttributeValue = string | number;

export const STYLE_ATTRIBUTES = ['fill', 'stroke', 'stroke-width'] as const;
export type StyleAttribute = (typeof STYLE_ATTRIBUTES)[number];

const STYLE_ATTRIBUTE_SET: ReadonlySet<string> = new Set(STYLE_ATTRIBUTES);

export function isStyleAttribute(name: string): name is StyleAttribute {
  return STYLE_ATTRIBUTE_SET.has(name);
}

/**
 * Composite 模式中的 Component。
 *
 * 叶子图形与 Group 都继承 Shape，因此 move / scale / setAttribute
 * 以及树遍历可以对二者统一处理。叶子只需要实现自己的几何语义，
 * 公共样式和父子关系由抽象类统一维护。
 */
export abstract class Shape {
  readonly id: string;

  private parentReference: ShapeContainer | null = null;
  private readonly styles = new Map<StyleAttribute, string>();
  private readonly pluginAttributesValue = new Map<string, string>();

  protected constructor(id: string) {
    const normalized = id.trim();
    if (normalized.length === 0) {
      throw new SvgEditorError('invalid-id', 'shape id must not be empty');
    }
    this.id = normalized;
  }

  abstract readonly type: ShapeType;

  get parent(): ShapeContainer | null {
    return this.parentReference;
  }

  /**
   * 仅供 ShapeContainer 调用：append/remove 时维护反向引用。
   * 不把它做成公共业务 API，避免调用方绕过容器的顺序约束。
   */
  attachParent(parent: ShapeContainer | null): void {
    this.parentReference = parent;
  }

  abstract move(dx: number, dy: number): void;

  abstract scale(factor: number): void;

  abstract accept<T>(visitor: ShapeVisitor<T>): T;

  /** 各叶子图形返回自己的几何属性，Group 返回空对象。 */
  abstract get geometry(): Readonly<Record<string, AttributeValue>>;

  get attributes(): Readonly<Record<string, AttributeValue>> {
    return {
      id: this.id,
      ...this.geometry,
      ...this.styleAttributes,
    };
  }

  get styleAttributes(): Readonly<Record<string, string>> {
    return Object.fromEntries(this.styles);
  }

  /** 插件附加属性（例如 box 的 data-kind）；不进入 undo 快照与 set 白名单。 */
  get pluginAttributes(): Readonly<Record<string, string>> {
    return Object.fromEntries(this.pluginAttributesValue);
  }

  setPluginAttribute(name: string, value: string): void {
    this.pluginAttributesValue.set(name, value);
  }

  getStyle(name: StyleAttribute): string | undefined {
    return this.styles.get(name);
  }

  /** 撤销“给原本没有该样式的图形新增样式”时需要的反向操作。 */
  removeStyle(name: StyleAttribute): void {
    this.styles.delete(name);
  }

  /**
   * 模板方法：公共样式统一处理，几何属性交给具体图形。
   * 这样 set 命令不需要按图形类型写 switch。
   */
  setAttribute(name: string, value: AttributeValue): void {
    if (isStyleAttribute(name)) {
      this.styles.set(name, String(value));
      return;
    }
    this.setGeometryAttribute(name, value);
  }

  protected abstract setGeometryAttribute(name: string, value: AttributeValue): void;

  protected readNumber(value: AttributeValue, name: string): number {
    const numeric = typeof value === 'number' ? value : Number(value);
    if (!Number.isFinite(numeric)) {
      throw new SvgEditorError('invalid-attribute', `invalid numeric value for ${name}: ${String(value)}`);
    }
    return numeric;
  }

  protected assertScaleFactor(factor: number): void {
    if (!Number.isFinite(factor) || factor <= 0) {
      throw new SvgEditorError('invalid-scale', 'scale factor must be positive');
    }
  }

  protected unknownAttribute(name: string): never {
    throw new SvgEditorError('unknown-attribute', `unknown attribute: ${name}`);
  }
}
