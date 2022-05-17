// classes
import { Persimon } from "../../classes/Persimon";
// utils
import executePrismaCommand from "../../lib/utils/executePrismaCommand";
import transpile from "./transpile";

import type { PersimonParameters } from "../../classes/Persimon";

export default async function prisma(
  params: PersimonParameters,
  args: string[]
) {
  try {
    const { verbose, fast } = params;
    transpile({ verbose });

    const persimon = new Persimon(params);

    if (!fast) {
      await persimon.generatePrismaSchema();
      executePrismaCommand("format", verbose);
    }

    executePrismaCommand(args.join(" "), true);
  } catch (e) {
    console.error(e);
  }
}
