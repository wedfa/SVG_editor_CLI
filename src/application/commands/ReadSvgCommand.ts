import type { CommandResult, DocumentCommand } from '../Command.ts';
import type { EditorSession } from '../EditorSession.ts';
import type { DocumentReader } from '../ports/DocumentReader.ts';
import { countDocumentShapes } from '../../shared/shapeTree.ts';

/** read：通过端口读取 SVG，成功后才替换当前文档。 */
export class ReadSvgCommand implements DocumentCommand {
  readonly kind = 'io' as const;
  readonly name = 'read';

  private readonly session: EditorSession;
  private readonly reader: DocumentReader;
  private readonly path: string;

  constructor(session: EditorSession, reader: DocumentReader, path: string) {
    this.session = session;
    this.reader = reader;
    this.path = path;
  }

  execute(): CommandResult {
    const result = this.reader.read(this.path);
    this.session.openDocument(result.document);

    return {
      message: `read ${this.path} (${countDocumentShapes(result.document.root)} elements)`,
      warnings: result.warnings,
    };
  }
}
