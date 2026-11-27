import { SvgEditorError } from '../../shared/errors.ts';

/** 插件构造参数校验：与 Phase 1 ShapeFactory 的报错保持一致。 */
export function expectArgumentCount(
  usage: string,
  args: readonly string[],
  min: number,
  max: number,
): void {
  if (args.length < min || args.length > max) {
    throw new SvgEditorError('usage', `usage: create ${usage}`);
  }
}

export function numberArgument(
  args: readonly string[],
  index: number,
  name: string,
): number {
  const raw = args[index];
  if (raw === undefined) {
    throw new SvgEditorError('usage', `missing ${name}`);
  }
  const value = Number(raw);
  if (!Number.isFinite(value)) {
    throw new SvgEditorError('invalid-number', `invalid ${name}: ${raw}`);
  }
  return value;
}

/** 读回时的数值属性：缺失或非法时按 0 处理，保持 Phase 1 行为。 */
export function attributeNumber(
  attributes: Readonly<Record<string, string>>,
  name: string,
): number {
  const value = Number(attributes[name] ?? '0');
  return Number.isFinite(value) ? value : 0;
}
