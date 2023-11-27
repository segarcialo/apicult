import chalk from "chalk";
import { ChildProcess, spawn } from "child_process";
import { resolve as resolvePath } from "node:path";

import { Apicult, log } from "@/classes/Apicult";
import { flatten } from "@/lib/utils/lodash";

export interface ExecuteCommandParams {
  command: string | string[];
  verbose?: boolean;
  name: string;
  apicult: Apicult;
}

export const childProcesses: Record<
  number,
  { process: ChildProcess; name: string }
> = [];

export default async function executeCommand(params: ExecuteCommandParams) {
  const sanitizedCommand = flatten<string>([params.command]);

  if (params.apicult.maxOldSpaceSize) {
    sanitizedCommand.unshift(
      `--max-old-space-size=${params.apicult.maxOldSpaceSize}`
    );
  }

  log.trace(
    `Executing command in ${params.verbose ? "verbose" : "silent"} mode...`
  );
  const logCommand = `"${params.apicult.nodeBin}" ${sanitizedCommand.join(
    " "
  )}`;
  log.trace(chalk.dim(`\t${logCommand}`));

  return new Promise<number>((resolve, reject) => {
    const child = spawn(params.apicult.nodeBin, sanitizedCommand, {
      ...(params.verbose ? { stdio: "inherit" } : {}),
      cwd: resolvePath(),
    });

    childProcesses[child.pid] = {
      name: params.name,
      process: child,
    };

    child.on("error", reject);

    child.on("close", (exitCode) => {
      log.trace(`Command exited with code ${exitCode}`);
      delete childProcesses[child.pid];
      return resolve(child.pid);
    });
  });
}
