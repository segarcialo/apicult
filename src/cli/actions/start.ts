import { Apicult, log } from "@/classes/Apicult";
import { ApicultCliParameters } from "@/cli";

export default async function start(
  apicult: Apicult,
  params: ApicultCliParameters,
  args: string[]
) {
  try {
    await apicult.start().catch((e) => {
      log.error(e);
    });
  } catch (e) {
    log.error(e);
  }
}
