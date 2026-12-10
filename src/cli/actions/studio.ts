import { includes } from "lodash";

import { Apicult, log } from "@/classes/Apicult";
import { ApicultCliParameters } from "@/cli";
import executePrismaCommand from "@/lib/prisma/executePrismaCommand";

export default async function studio(
  apicult: Apicult,
  params: ApicultCliParameters,
  args: string[]
) {
  let doRetry = false;

  try {
    const exitCode = await executePrismaCommand({
      command: "studio",
      apicult,
      verbose: true,
      args: [],
    }).catch((e) => {
      log.error(e);
      doRetry = includes(e.toString(), "@prisma/client did not initialize yet");
      return 1;
    });

    // Propagate the Prisma CLI exit code to `apicult`
    if (exitCode !== 0 && !doRetry) {
      process.exitCode = exitCode;
    }
  } catch (e) {
    log.error(e);
    doRetry = includes(e.toString(), "@prisma/client did not initialize yet");
  }

  return doRetry;
}
