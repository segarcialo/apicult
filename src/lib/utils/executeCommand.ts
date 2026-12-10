import { spawn } from "child_process";
import { flatten } from "lodash";

import { Apicult, log } from "@/classes/Apicult";

export interface ExecuteCommandParams {
  command: string | string[];
  apicult: Apicult;
  verbose: boolean;
}

export default async function executeCommand({
  command,
  apicult,
  verbose,
}: ExecuteCommandParams) {
  const sanitizedCommand = flatten([command]);

  if (apicult.maxOldSpaceSize) {
    sanitizedCommand.unshift(`--max-old-space-size=${apicult.maxOldSpaceSize}`);
  }

  log.trace(`Executing command in ${verbose ? "verbose" : "silent"} mode:`);
  log.trace(`\t"${apicult.nodeBin}" ${sanitizedCommand.join(" ")}`);

  /**
   * Resolves with the exit code of the child process.
   * Callers decide what to do with a non-zero code
   * (it used to be ignored, hiding failed Prisma commands)
   */
  return new Promise<number>((resolve, reject) => {
    const child = spawn(
      apicult.nodeBin,
      sanitizedCommand,
      verbose
        ? {
            stdio: "inherit",
          }
        : {}
    );

    child.on("error", reject);

    child.on("close", (code, signal) => {
      if (code !== 0) {
        log.debug(
          `Command exited with code ${code}${signal ? ` (signal ${signal})` : ""}`
        );
      }

      resolve(code ?? 1);
    });
  });
}
