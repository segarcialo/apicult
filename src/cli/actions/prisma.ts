// dependencies
import { execSync } from "child_process";
import { removeSync, copySync } from "fs-extra";
import rc from "rc";
import { config as loadEnv } from "dotenv";

// classes
import { Persimon } from "../../classes/Persimon";

interface StartArgs {
  verbose: boolean;
  args: string[];
  fast: boolean;
}

const getPrismaCommand = (command: string) =>
  `node ./node_modules/persimon/node_modules/prisma/build ${command} --schema ./.persimon/schema.prisma`;

const executeCommand = (command: string, verbose: boolean) => {
  execSync(command, verbose ? { stdio: "inherit" } : {});
};

export default async (params?: StartArgs) => {
  try {
    const { verbose, args, fast } = params;

    loadEnv();

    if (!fast) {
      removeSync("./.persimon/dist");

      executeCommand("tsc", verbose);
    }

    const persimon = new Persimon({
      ...rc("persimon"),
    });

    if (!fast) {
      await persimon.generatePrismaSchema().catch(console.error);

      executeCommand(getPrismaCommand("format"), verbose);

      copySync(
        "./node_modules/.prisma",
        "./node_modules/persimon/node_modules/.prisma",
        { overwrite: true }
      );
    }

    executeCommand(getPrismaCommand(args.join(" ")), true);
  } catch (e) {
    console.error(e);
  }
};
