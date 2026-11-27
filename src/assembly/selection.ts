/**
 * 装配默认值。
 *
 * 最终架构只保留一个装配选择点：命令行开关。
 * - 默认：代码装配（composition root 显式激活插件）；
 * - --config <file>：配置装配（加载器按 plugins.config.json 装入）；
 * - --builtins-only：代码装配但只装内置插件，用于 Phase 1 基线对照。
 */
export type AssemblyMode = 'code' | 'config';

/** 默认装配方式；--config 可覆盖为 config。 */
export const DEFAULT_ASSEMBLY: AssemblyMode = 'code';

/** 默认是否装入新增的可选插件；--builtins-only 可关闭。 */
export const DEFAULT_OPTIONAL_PLUGINS = true;
