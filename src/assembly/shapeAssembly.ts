import type { ShapeRegistry } from '../kernel/ShapeRegistry.ts';
import { assembleRuntime } from './runtime.ts';

/**
 * 仅装配 ShapeProvider 扩展点的便捷入口（测试与读入器使用）。
 *
 * 真正的装配策略在 runtime.ts；这里只转发默认代码装配的结果。
 */
export async function assembleShapes(): Promise<ShapeRegistry> {
  return (await assembleRuntime()).shapes;
}
