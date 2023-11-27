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
    await executePrismaCommand({
      command: "studio",
      apicult,
      verbose: true,
      args: [],
    }).catch((e) => {
      log.error(e);
      doRetry = e.toString().includes("@prisma/client did not initialize yet");
    });
  } catch (e) {
    log.error(e);
    doRetry = e.toString().includes("@prisma/client did not initialize yet");
  }

  return doRetry;
}
