import type { CommandResult, DocumentCommand } from '../Command.ts';
import type { EditorSession } from '../EditorSession.ts';
import type { DocumentWriter } from '../ports/DocumentWriter.ts';
import { countDocumentShapes } from '../../shared/shapeTree.ts';
import { SvgEditorError } from '../../shared/errors.ts';

/** save：显式路径优先，否则使用 read 时的来源路径。 */
export class SaveSvgCommand implements DocumentCommand {
  readonly kind = 'io' as const;
  readonly name = 'save';

  private readonly session: EditorSession;
  private readonly writer: DocumentWriter;
  private readonly explicitPath: string | null;

  constructor(session: EditorSession, writer: DocumentWriter, explicitPath: string | null) {
    this.session = session;
    this.writer = writer;
    this.explicitPath = explicitPath;
  }

  execute(): CommandResult {
    const document = this.session.document;
    const path = this.explicitPath ?? document.sourcePath;
    if (path === null) {
      throw new SvgEditorError('missing-path', 'no file path; use save <file.svg>');
    }

    this.writer.write(document, path);
    document.setSourcePath(path);
    this.session.markSaved();

    return {
      message: `saved to ${path} (${countDocumentShapes(document.root)} elements)`,
    };
  }
}
