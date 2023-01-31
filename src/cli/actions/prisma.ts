import { includes } from "lodash";

import { Apicult, log } from "@/classes/Apicult";
import { ApicultCliParameters } from "@/cli";
import executePrismaCommand from "@/lib/prisma/executePrismaCommand";

export default async function prisma(
  apicult: Apicult,
  params: ApicultCliParameters,
  args: string[]
) {
  let doRetry = false;

  try {
    await executePrismaCommand({
      apicult,
      command: "",
      args,
      verbose: true,
    }).catch((e) => {
      log.error(e);
      doRetry = includes(e.toString(), "@prisma/client did not initialize yet");
    });
  } catch (e) {
    doRetry = includes(e.toString(), "@prisma/client did not initialize yet");
    log.error(e);
  }

  return doRetry;
}
