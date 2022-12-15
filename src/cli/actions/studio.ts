import { Apicult, log } from "@/classes/Apicult";
import { ApicultCliParameters } from "@/cli";
import executePrismaCommand from "@/lib/prisma/executePrismaCommand";

export default async function studio(
  apicult: Apicult,
  params: ApicultCliParameters,
  args: string[]
) {
  try {
    await executePrismaCommand({
      command: "studio",
      apicult,
      verbose: true,
      args: [],
    });
  } catch (e) {
    log.error(e);
  }
}
