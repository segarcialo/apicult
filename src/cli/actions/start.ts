import { includes } from "lodash";

import { Apicult, log } from "@/classes/Apicult";
import { ApicultCliParameters } from "@/cli";

export default async function start(
  apicult: Apicult,
  params: ApicultCliParameters,
  args: string[]
) {
  let doRetry = false;

  try {
    await apicult.start().catch((e) => {
      log.error(e);
      doRetry = includes(e.toString(), "@prisma/client did not initialize yet");
    });
  } catch (e) {
    log.error(e);
    doRetry = includes(e.toString(), "@prisma/client did not initialize yet");
  }

  return doRetry;
}
