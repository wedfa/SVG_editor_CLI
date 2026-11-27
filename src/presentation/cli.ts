import { createInterface } from 'node:readline/promises';
import { pathToFileURL } from 'node:url';

import { EditorSession } from '../application/EditorSession.ts';
import { assembleRuntime } from '../assembly/runtime.ts';
import { CommandDispatcher } from './CommandDispatcher.ts';
import { SvgReader } from '../infrastructure/svg/SvgReader.ts';
import { SvgWriter } from '../infrastructure/svg/SvgWriter.ts';

const PROMPT = 'svg> ';

async function main(): Promise<void> {
  console.log("svg-editor 0.1 — type 'help' for commands");

  const session = new EditorSession();
  const runtime = await assembleRuntime(session);
  const reader = new SvgReader(runtime.shapes);
  const writer = new SvgWriter();
  const dispatcher = new CommandDispatcher(
    {
      session,
      reader,
      writer,
      shapes: runtime.shapes,
      commands: runtime.commands,
      decorators: runtime.decorators,
      attributeHandlers: runtime.context.attributes,
    },
    runtime.commands,
  );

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

      for (const output of dispatcher.dispatch(raw)) {
        console.log(output);
      }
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
