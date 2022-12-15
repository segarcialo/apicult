import { Apicult, log } from "@/classes/Apicult";
import { ApicultCliParameters } from "@/cli";
import executePrismaCommand from "@/lib/prisma/executePrismaCommand";

export default async function prisma(
  apicult: Apicult,
  params: ApicultCliParameters,
  args: string[]
) {
  try {
    await executePrismaCommand({
      apicult,
      command: "",
      args,
      verbose: true,
    });
  } catch (e) {
    log.error(e);
  }
}
