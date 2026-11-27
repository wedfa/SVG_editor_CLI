/**
 * 装配方式选择处。
 *
 * 内核与扩展点都不知道插件是怎么装进来的；这里的取值决定
 * composition root 用哪种方式装配插件。当前使用配置装配：
 * 插件清单写在仓库根的 plugins.config.json。
 */
export type AssemblyMode = 'code' | 'config';

/** 第一个扩展点（ShapeProvider）使用的装配方式。 */
export const SHAPE_ASSEMBLY: AssemblyMode = 'config';
