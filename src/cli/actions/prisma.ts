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
    const { verbose, args, fast } = params;

    if (!fast) {
      removeSync("./.persimon/dist");

      if (params.typescript) {
        // If Typescript, run `tsc` command to compile files to JS into dist folder
        executeCommand(
          `${params.runCommand} --skipLibCheck --project ${params.tsConfig}`,
          verbose
        );
      } else {
        // If Javascript, just copy files to dist folder
        copySync("./src", ".persimon/dist", { overwrite: true });
      }
    }

    const persimon = new Persimon(params);

    if (!fast) {
      await persimon.generatePrismaSchema();

      executePrismaCommand("format", verbose);

      copySync(
        "./node_modules/.prisma",
        "./node_modules/persimon/node_modules/.prisma",
        { overwrite: true }
      );
    }

    executePrismaCommand(args.join(" "), true);
  } catch (e) {
    console.error(e);
  }
};
