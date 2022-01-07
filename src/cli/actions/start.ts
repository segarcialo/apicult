// dependencies
import { removeSync, copySync } from "fs-extra";

// classes
import { Persimon } from "../../classes/Persimon";
import type { PersimonParameters } from "../../classes/Persimon";

// utils
import executeCommand from "../../lib/utils/executeCommand";
import executePrismaCommand from "../../lib/utils/executePrismaCommand";

export default async (params: PersimonParameters) => {
  try {
    const { verbose, fast } = params;

    if (!fast) {
      removeSync("./.persimon/dist");
      executeCommand(params.runCommand, verbose);
    }

    const persimon = new Persimon(params);

    if (persimon.hasErrors) {
      return process.exit(1);
    }

    if (!fast) {
      await persimon.generatePrismaSchema().catch(console.error);

      executePrismaCommand("format", verbose);

      copySync(
        "./node_modules/.prisma",
        "./node_modules/persimon/node_modules/.prisma",
        { overwrite: true }
      );

      executePrismaCommand("generate", verbose);
    }

    await persimon.start().catch((e) => {
      console.error(e);
    });
  } catch (e) {
    console.error(e);
  }
};
