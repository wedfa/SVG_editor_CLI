import type { Shape } from '../domain/Shape.ts';
import { SvgEditorError } from '../shared/errors.ts';
import type { ShapeElement, ShapeProvider } from './extensions/ShapeProvider.ts';

/**
 * 图形类型注册表：扩展点 1 的调用入口。
 *
 * 内核从这里拿 provider，不再按类型名写 switch；重复注册与未知类型
 * 都通过统一错误暴露。注册顺序即读回时的认领顺序。
 */
export class ShapeRegistry {
  private readonly providers: ShapeProvider[] = [];
  private readonly byType = new Map<string, ShapeProvider>();

  register(provider: ShapeProvider): void {
    if (this.byType.has(provider.type)) {
      throw new SvgEditorError(
        'duplicate-shape-provider',
        `shape provider already registered: ${provider.type}`,
      );
    }
    this.byType.set(provider.type, provider);
    this.providers.push(provider);
  }

  has(type: string): boolean {
    return this.byType.has(type);
  }

  get(type: string): ShapeProvider | undefined {
    return this.byType.get(type);
  }

  types(): readonly string[] {
    return this.providers.map((provider) => provider.type);
  }

  create(type: string, id: string, args: readonly string[]): Shape {
    const provider = this.byType.get(type);
    if (provider === undefined) {
      throw new SvgEditorError(
        'unknown-shape-type',
        `unknown shape type: ${type} (is the plugin loaded?)`,
      );
    }
    return provider.create(id, args);
  }

  /**
   * 读回时的元素认领：先让显式声明的 claimsElement 认领，
   * 再退回按 xmlTag 的默认匹配，避免通用标签抢先认领特化元素。
   */
  findElementProvider(element: ShapeElement): ShapeProvider | undefined {
    for (const provider of this.providers) {
      if (provider.claimsElement?.(element) === true) {
        return provider;
      }
    }
    return this.providers.find(
      (provider) => provider.claimsElement === undefined && provider.xmlTag === element.tagName,
    );
  }

  /** 装配失败回滚用：返回当前 provider 列表的快照。 */
  snapshot(): readonly ShapeProvider[] {
    return [...this.providers];
  }

  restore(snapshot: readonly ShapeProvider[]): void {
    this.providers.length = 0;
    this.byType.clear();
    for (const provider of snapshot) {
      this.register(provider);
    }
  }
}
