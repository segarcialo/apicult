// dependencies
import { removeSync, copySync } from "fs-extra";

// classes
import { Persimon } from "../../classes/Persimon";
import type { PersimonParameters } from "../../classes/Persimon";

// utils
import executeCommand from "../../lib/utils/executeCommand";
import executePrismaCommand, {
  prismaSchema,
} from "../../lib/utils/executePrismaCommand";
import { fromFile as hashFile } from "hasha";

export default async (params: PersimonParameters) => {
  try {
    const { verbose, fast } = params;

    /**
     * There are several edge-cases for the start command
     * 1. First time start where neither prisma schema nor prisma client code is generated
     * 2. Start where everything is already generated and there are no schema changes
     * 3. Start where everything is already generated and there are schema changes
     * 4. Start where prisma schema has been deleted
     */

    if (!fast) {
      // removeSync("./.persimon/dist");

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
};
