import { Persimon } from "@/classes/Persimon";
import { PersimonCliParameters } from "@/cli";
import executePrismaCommand from "@/lib/prisma/executePrismaCommand";

export default async function prisma(
  persimon: Persimon,
  params: PersimonCliParameters,
  args: string[]
) {
  try {
    executePrismaCommand({
      persimon,
      command: args.join(" "),
      verbose: true,
    });
  } catch (e) {
    Persimon.log.error(e);
  }
}
