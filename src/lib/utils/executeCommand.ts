import chalk from "chalk";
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

  log.trace(`Executing command in ${verbose ? "verbose" : "silent"} mode...`);
  const logCommand = `"${apicult.nodeBin}" ${sanitizedCommand.join(" ")}`;
  log.trace(chalk.dim(`\t${logCommand}`));

  return new Promise<void>((resolve, reject) => {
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

    child.on("close", resolve);
  });
}
