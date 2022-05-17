// dependencies

// classes
import { Persimon } from "../../classes/Persimon";
// utils
import executePrismaCommand, { prismaSchema } from "../../lib/utils/executePrismaCommand";
import { hashFile } from "../../lib/utils/hash";
import transpile from "./transpile";

import type { PersimonParameters } from "../../classes/Persimon";

export default async function start(
  params: PersimonParameters,
  args: string[]
) {
  try {
    const { verbose, fast } = params;

    await transpile({ verbose });

    // Create a new full Persimon instance
    const persimon = new Persimon(params);

    if (persimon.hasErrors) {
      return process.exit(1);
    }

    if (!fast) {
      // Generate a new Schema from the new Persimon instance
      // It has models, controllers and stuff to generate
      // That is the reason why it is not generated with the previous instance
      persimon.generatePrismaSchema();
      executePrismaCommand("format", verbose);

      const newPrismaSchema = await hashFile(prismaSchema);

      if (newPrismaSchema !== params.prismaSchema) {
        executePrismaCommand("generate", verbose);
      }
    }

    await persimon.start().catch((e) => {
      console.error(e);
    });
  } catch (e) {
    console.error(e);
  }
}
