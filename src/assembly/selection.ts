/**
 * 装配方式选择处。
 *
 * 内核与扩展点都不知道插件是怎么装进来的；这里的取值决定
 * composition root 用哪种方式装配插件。每个扩展点单独选择，
 * 便于逐个验证代码装配与配置装配。
 */
export type AssemblyMode = 'code' | 'config';

/** 第一个扩展点（ShapeProvider）使用的装配方式。 */
export const SHAPE_ASSEMBLY: AssemblyMode = 'config';

/** 第二个扩展点（Command）使用的装配方式。 */
export const COMMAND_ASSEMBLY: AssemblyMode = 'config';

/** 第三个扩展点（TreeDecorator）使用的装配方式。 */
export const TREE_ASSEMBLY: AssemblyMode = 'config';

/** 第四个扩展点（AttributeHandler）使用的装配方式。 */
export const ATTRIBUTE_ASSEMBLY: AssemblyMode = 'config';
