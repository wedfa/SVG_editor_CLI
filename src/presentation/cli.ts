import { createInterface } from 'node:readline/promises';
import { pathToFileURL } from 'node:url';

const PROMPT = 'svg> ';

export const HELP_TEXT = `Commands (scaffold step: parser/execution lands in the next step)

  Document
    init [w] [h]                 new canvas (default 800x600)
    read <file.svg>              load an SVG document
    save [file.svg]              save current document
    canvas [w] [h]               show or resize the canvas

  Editing
    create <type> <id> [params] [in <containerId>]
    delete <id>                  delete a shape and its descendants
    move <id> <dx> <dy>          move (Composite: recurses into groups)
    scale <id> <factor>          scale (Composite: recurses into groups)
    set <id> <attr> <value>      set a style or geometry attribute
    group <newGid> <id>...       collect existing shapes into a new group
    ungroup <gid>                dissolve a group
    addto <gid> <id>             move an existing shape into a group
    front <id> / back <id>       change z-order

  History
    undo / redo                  one editing command = one undo unit

  Display
    tree [id]                    show the document tree
    show <id>                    show one shape's attributes
    help                         show this help

  Shell
    exit / quit                  leave the editor

Lines beginning with # are comments. Text arguments use double quotes.
`;

const KNOWN_COMMANDS: ReadonlySet<string> = new Set([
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
  'exit',
  'quit',
]);

async function main(): Promise<void> {
  console.log("svg-editor 0.1 — type 'help' for commands");

  const readline = createInterface({
    input: process.stdin,
    output: process.stdout,
    terminal: process.stdin.isTTY === true,
  });

  try {
    readline.setPrompt(PROMPT);
    readline.prompt();

    for await (const line of readline) {
      const raw = line.trim();
      if (raw.length === 0 || raw.startsWith('#')) {
        readline.prompt();
        continue;
      }

      const commandName = raw.split(/\s+/)[0] ?? '';
      if (commandName === 'exit' || commandName === 'quit') {
        break;
      }
      if (commandName === 'help') {
        console.log(HELP_TEXT);
        readline.prompt();
        continue;
      }
      if (KNOWN_COMMANDS.has(commandName)) {
        console.log(`error: command '${commandName}' is not implemented in scaffold step`);
        readline.prompt();
        continue;
      }
      console.log(`error: unknown command: ${commandName}`);
      readline.prompt();
    }
  } finally {
    readline.close();
  }

  console.log('bye');
}

const entryPath = process.argv[1];
if (entryPath !== undefined && import.meta.url === pathToFileURL(entryPath).href) {
  await main();
}
