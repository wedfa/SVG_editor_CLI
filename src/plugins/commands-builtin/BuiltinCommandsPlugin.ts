import type { ParsedCommand, Token } from '../../presentation/parser/CommandParser.ts';
import { HELP_TEXT } from '../../presentation/HelpText.ts';
import { TreeFormatter } from '../../presentation/format/TreeFormatter.ts';
import { ShowFormatter } from '../../presentation/format/ShowFormatter.ts';
import type { EditorSession } from '../../application/EditorSession.ts';
import type { DocumentReader } from '../../application/ports/DocumentReader.ts';
import type { DocumentWriter } from '../../application/ports/DocumentWriter.ts';
import type { CommandRegistry } from '../../kernel/CommandRegistry.ts';
import type { TreeDecoratorRegistry } from '../../kernel/TreeDecoratorRegistry.ts';
import type { AttributeHandlerRegistry } from '../../kernel/AttributeHandlerRegistry.ts';
import type { ShapeRegistry } from '../../kernel/ShapeRegistry.ts';
import type { CommandContext, CommandProvider, CommandToken } from '../../kernel/extensions/Command.ts';
import type { PluginContext } from '../../kernel/PluginContext.ts';
import { CreateShapeCommand } from '../../application/commands/CreateShapeCommand.ts';
import { MoveShapeCommand } from '../../application/commands/MoveShapeCommand.ts';
import { DeleteShapeCommand } from '../../application/commands/DeleteShapeCommand.ts';
import { ScaleShapeCommand } from '../../application/commands/ScaleShapeCommand.ts';
import { SetAttributeCommand } from '../../application/commands/SetAttributeCommand.ts';
import { GroupShapesCommand } from '../../application/commands/GroupShapesCommand.ts';
import { UngroupCommand } from '../../application/commands/UngroupCommand.ts';
import { AddToGroupCommand } from '../../application/commands/AddToGroupCommand.ts';
import { ReorderShapeCommand, type ReorderDirection } from '../../application/commands/ReorderShapeCommand.ts';
import { InitCanvasCommand } from '../../application/commands/InitCanvasCommand.ts';
import { ReadSvgCommand } from '../../application/commands/ReadSvgCommand.ts';
import { SaveSvgCommand } from '../../application/commands/SaveSvgCommand.ts';
import { ResizeCanvasCommand } from '../../application/commands/ResizeCanvasCommand.ts';
import type { CommandResult } from '../../application/Command.ts';
import { Group } from '../../domain/Group.ts';
import type { Shape } from '../../domain/Shape.ts';
import { DuplicateIdError, SvgEditorError } from '../../shared/errors.ts';

/**
 * 内置命令插件：Phase 1 的全部命令改为通过 Command 扩展点注册。
 *
 * 内核只按名字查表并调用 run；这里保留原来的分派与实现细节，
 * 行为与输出与 Phase 1 保持一致。
 */
export class BuiltinCommandProvider implements CommandProvider {
  readonly names = [
    'init',
    'read',
    'save',
    'canvas',
    'create',
    'delete',
    'move',
    'scale',
    'set',
    'group',
    'ungroup',
    'addto',
    'front',
    'back',
    'undo',
    'redo',
    'tree',
    'show',
    'help',
  ];

  readonly helpText = HELP_TEXT;

  private session!: EditorSession;
  private reader!: DocumentReader;
  private writer!: DocumentWriter;
  private shapes!: ShapeRegistry;
  private commands!: CommandRegistry;
  private decorators!: TreeDecoratorRegistry;
  private attributeHandlers!: AttributeHandlerRegistry;
  private readonly treeFormatter = new TreeFormatter();
  private readonly showFormatter = new ShowFormatter();

  run(name: string, args: readonly CommandToken[], context: CommandContext): string[] {
    this.session = context.session;
    this.reader = context.reader;
    this.writer = context.writer;
    this.shapes = context.shapes;
    this.commands = context.commands;
    this.decorators = context.decorators;
    this.attributeHandlers = context.attributeHandlers;
    return this.execute({ name, args });
  }

  private execute(command: ParsedCommand): string[] {
    const { name, args } = command;

    if (name === 'help') {
      return [this.commands.helpText()];
    }
    if (name === 'init') {
      return this.init(args);
    }
    if (name === 'read') {
      return this.read(args);
    }

    if (!this.session.hasDocument) {
      throw new SvgEditorError('no-document', "no document. use 'init' or 'read' first");
    }

    switch (name) {
      case 'save':
        return this.save(args);
      case 'canvas':
        return this.canvas(args);
      case 'create':
        return this.create(args);
      case 'delete':
        return this.delete(args);
      case 'move':
        return this.move(args);
      case 'scale':
        return this.scale(args);
      case 'set':
        return this.set(args);
      case 'group':
        return this.group(args);
      case 'ungroup':
        return this.ungroup(args);
      case 'addto':
        return this.addto(args);
      case 'front':
        return this.reorder(args, 'front');
      case 'back':
        return this.reorder(args, 'back');
      case 'undo':
        return this.undo(args);
      case 'redo':
        return this.redo(args);
      case 'tree':
        return this.tree(args);
      case 'show':
        return this.show(args);
      default:
        throw new SvgEditorError('unknown-command', `unknown command: ${name}`);
    }
  }

  private init(args: readonly Token[]): string[] {
    this.assertArgumentCount(args, 0, 2, 'init [w] [h]');
    const width = args[0] === undefined ? 800 : this.number(args[0], 'width');
    const height = args[1] === undefined ? 600 : this.number(args[1], 'height');
    const result = this.session.history.execute(
      new InitCanvasCommand(this.session, width, height),
    );
    return resultLines(result);
  }

  private read(args: readonly Token[]): string[] {
    this.assertArgumentCount(args, 1, 1, 'read <file.svg>');
    const path = args[0]?.value ?? '';
    const result = this.session.history.execute(
      new ReadSvgCommand(this.session, this.reader, path),
    );
    return resultLines(result);
  }

  private save(args: readonly Token[]): string[] {
    this.assertArgumentCount(args, 0, 1, 'save [file.svg]');
    const path = args[0]?.value ?? null;
    const result = this.session.history.execute(
      new SaveSvgCommand(this.session, this.writer, path),
    );
    return resultLines(result);
  }

  private canvas(args: readonly Token[]): string[] {
    const document = this.session.document;
    if (args.length === 0) {
      return [`canvas ${document.width}x${document.height}`];
    }
    this.assertArgumentCount(args, 2, 2, 'canvas [w] [h]');
    const width = this.number(args[0] as Token, 'width');
    const height = this.number(args[1] as Token, 'height');
    const result = this.session.history.execute(
      new ResizeCanvasCommand(document, width, height),
    );
    return resultLines(result);
  }

  private create(args: readonly Token[]): string[] {
    const parsed = this.extractInClause(args);
    if (parsed.body.length < 2) {
      throw new SvgEditorError('usage', 'usage: create <type> <id> [params] [in <containerId>]');
    }

    const type = parsed.body[0]?.value ?? '';
    const id = parsed.body[1]?.value ?? '';
    const document = this.session.document;

    if (document.hasShape(id)) {
      throw new DuplicateIdError(id);
    }

    let parent: Group = document.root;
    if (parsed.containerId !== null) {
      parent = this.groupTarget(parsed.containerId);
    }

    const shape = this.shapes.create(
      type,
      id,
      parsed.body.slice(2).map((token) => token.value),
    );

    const result = this.session.history.execute(
      new CreateShapeCommand(document, shape, parent),
    );
    const suffix = parsed.containerId === null ? '' : ` in g#${parsed.containerId}`;
    return resultLines({ ...result, message: `${result.message}${suffix}` });
  }

  private delete(args: readonly Token[]): string[] {
    this.assertArgumentCount(args, 1, 1, 'delete <id>');
    const document = this.session.document;
    const shape = this.editableShape(args[0]?.value ?? '');
    return resultLines(
      this.session.history.execute(new DeleteShapeCommand(document, shape)),
    );
  }

  private move(args: readonly Token[]): string[] {
    this.assertArgumentCount(args, 3, 3, 'move <id> <dx> <dy>');
    const shape = this.editableShape(args[0]?.value ?? '');
    const dx = this.number(args[1] as Token, 'dx');
    const dy = this.number(args[2] as Token, 'dy');
    return resultLines(this.session.history.execute(new MoveShapeCommand(shape, dx, dy)));
  }

  private scale(args: readonly Token[]): string[] {
    this.assertArgumentCount(args, 2, 2, 'scale <id> <factor>');
    const shape = this.editableShape(args[0]?.value ?? '');
    const factor = this.number(args[1] as Token, 'factor');
    return resultLines(this.session.history.execute(new ScaleShapeCommand(shape, factor)));
  }

  private set(args: readonly Token[]): string[] {
    this.assertArgumentCount(args, 3, 3, 'set <id> <attr> <value>');
    const shape = this.editableShape(args[0]?.value ?? '');
    const attribute = args[1]?.value ?? '';
    const value = args[2]?.value ?? '';
    return resultLines(
      this.session.history.execute(new SetAttributeCommand(shape, attribute, value, this.attributeHandlers)),
    );
  }

  private group(args: readonly Token[]): string[] {
    if (args.length < 2) {
      throw new SvgEditorError('usage', 'usage: group <newGid> <id>...');
    }
    const groupId = args[0]?.value ?? '';
    const shapeIds = args.slice(1).map((token) => token.value);
    return resultLines(
      this.session.history.execute(
        new GroupShapesCommand(this.session.document, groupId, shapeIds),
      ),
    );
  }

  private ungroup(args: readonly Token[]): string[] {
    this.assertArgumentCount(args, 1, 1, 'ungroup <gid>');
    const shape = this.session.document.getShape(args[0]?.value ?? '');
    if (!(shape instanceof Group)) {
      throw new SvgEditorError('not-container', `not a container: ${shape.id}`);
    }
    return resultLines(
      this.session.history.execute(new UngroupCommand(this.session.document, shape)),
    );
  }

  private addto(args: readonly Token[]): string[] {
    this.assertArgumentCount(args, 2, 2, 'addto <gid> <id>');
    const group = this.groupTarget(args[0]?.value ?? '');
    const shape = this.editableShape(args[1]?.value ?? '');
    return resultLines(
      this.session.history.execute(new AddToGroupCommand(group, shape)),
    );
  }

  private reorder(args: readonly Token[], direction: ReorderDirection): string[] {
    this.assertArgumentCount(args, 1, 1, `${direction} <id>`);
    const shape = this.editableShape(args[0]?.value ?? '');
    return resultLines(
      this.session.history.execute(new ReorderShapeCommand(shape, direction)),
    );
  }

  private undo(args: readonly Token[]): string[] {
    this.assertArgumentCount(args, 0, 0, 'undo');
    return resultLines(this.session.history.undo());
  }

  private redo(args: readonly Token[]): string[] {
    this.assertArgumentCount(args, 0, 0, 'redo');
    return resultLines(this.session.history.redo());
  }

  private tree(args: readonly Token[]): string[] {
    this.assertArgumentCount(args, 0, 1, 'tree [id]');
    const document = this.session.document;
    if (args.length === 0) {
      return [this.treeFormatter.formatDocument(document, this.decorators.all())];
    }
    const shape = document.getShape(args[0]?.value ?? '');
    return [
      shape === document.root
        ? this.treeFormatter.formatDocument(document, this.decorators.all())
        : this.treeFormatter.formatSubtree(shape, document, this.decorators.all()),
    ];
  }

  private show(args: readonly Token[]): string[] {
    this.assertArgumentCount(args, 1, 1, 'show <id>');
    const document = this.session.document;
    return [
      this.showFormatter.format(
        document.getShape(args[0]?.value ?? ''),
        document.root,
      ),
    ];
  }

  private extractInClause(args: readonly Token[]): {
    body: readonly Token[];
    containerId: string | null;
  } {
    const index = args.findIndex(
      (token, position) => !token.quoted && token.value === 'in' && position >= 2,
    );
    if (index < 0) {
      return { body: args, containerId: null };
    }
    if (index !== args.length - 2) {
      throw new SvgEditorError(
        'usage',
        'usage: create <type> <id> [params] [in <containerId>]',
      );
    }
    return {
      body: args.slice(0, index),
      containerId: args[index + 1]?.value ?? '',
    };
  }

  private groupTarget(id: string): Group {
    const shape = this.session.document.index.get(id);
    if (shape === undefined) {
      throw new SvgEditorError('missing-container', `no such container: ${id}`);
    }
    if (!(shape instanceof Group)) {
      throw new SvgEditorError('not-container', `not a container: ${id}`);
    }
    return shape;
  }

  private editableShape(id: string): Shape {
    const shape = this.session.document.getShape(id);
    if (shape === this.session.document.root) {
      throw new SvgEditorError('root-shape', `cannot modify root container: ${id}`);
    }
    return shape;
  }

  private assertArgumentCount(
    args: readonly Token[],
    min: number,
    max: number,
    usage: string,
  ): void {
    if (args.length < min || args.length > max) {
      throw new SvgEditorError('usage', `usage: ${usage}`);
    }
  }

  private number(token: Token, name: string): number {
    const value = Number(token.value);
    if (!Number.isFinite(value)) {
      throw new SvgEditorError('invalid-number', `invalid ${name}: ${token.value}`);
    }
    return value;
  }
}

function resultLines(result: CommandResult): string[] {
  const lines = [...(result.warnings ?? [])];
  lines.push(result.message);
  return lines;
}

function errorLine(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  return `error: ${message}`;
}

/** 内置命令插件：把 Phase 1 命令表作为默认实现接入扩展点。 */
export class BuiltinCommandsPlugin {
  readonly name = 'builtin-commands';

  activate(context: PluginContext): void {
    context.commands.register(new BuiltinCommandProvider());
  }
}

export default new BuiltinCommandsPlugin();

