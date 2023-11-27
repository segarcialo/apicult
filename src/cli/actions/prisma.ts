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
      doRetry = e.toString().includes("@prisma/client did not initialize yet");
    });
  } catch (e) {
    doRetry = e.toString().includes("@prisma/client did not initialize yet");
    log.error(e);
  }

  return doRetry;
}
