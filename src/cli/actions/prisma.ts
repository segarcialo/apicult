import { Apicult, log } from "@/classes/Apicult";
import { ApicultCliParameters } from "@/cli";
import executePrismaCommand from "@/lib/prisma/executePrismaCommand";

export default async function prisma(
  apicult: Apicult,
  params: ApicultCliParameters,
  args: string[]
) {
  try {
    executePrismaCommand({
      apicult,
      command: args.join(" "),
      verbose: true,
    });
  } catch (e) {
    log.error(e);
  }
}
