import { createInterface } from 'node:readline/promises';
import { pathToFileURL } from 'node:url';

import { EditorSession } from '../application/EditorSession.ts';
import { assembleRuntime, type RuntimeOptions } from '../assembly/runtime.ts';
import { CommandDispatcher } from './CommandDispatcher.ts';
import { SvgReader } from '../infrastructure/svg/SvgReader.ts';
import { SvgWriter } from '../infrastructure/svg/SvgWriter.ts';

const PROMPT = 'svg> ';

interface CliOptions {
  readonly runtime: RuntimeOptions;
}

function parseArguments(argv: readonly string[]): CliOptions | null {
  let configPath: string | null = null;
  let builtinsOnly = false;

  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    if (argument === '--config') {
      const next = argv[index + 1];
      if (next === undefined || next.startsWith('--')) {
        console.error('error: --config requires a file path');
        return null;
      }
      configPath = next;
      index += 1;
      continue;
    }
    if (argument === '--builtins-only') {
      builtinsOnly = true;
    }
  }

  return {
    runtime:
      configPath === null
        ? { mode: 'code', optionalPlugins: !builtinsOnly }
        : { mode: 'config', configPath },
  };
}

async function main(): Promise<void> {
  const options = parseArguments(process.argv.slice(2));
  if (options === null) {
    return;
  }

  console.log("svg-editor 0.1 — type 'help' for commands");

  const session = new EditorSession();
  const runtime = await assembleRuntime(session, options.runtime);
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
