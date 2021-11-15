// dependencies
import { execSync } from "child_process";
import { removeSync, copySync } from "fs-extra";
import rc from "rc";
import { config as loadEnv } from "dotenv";

// classes
import { Persimon } from "../../classes/Persimon";
import type { PersimonParams } from "../../classes/Persimon";

interface StartArgs {
  verbose: boolean;
  mock: boolean;
  fast: boolean;
}

const getPrismaCommand = (command: string) =>
  `node ./node_modules/prisma/build ${command} --schema ./.persimon/schema.prisma`;
// `node ./node_modules/persimon/node_modules/prisma/build ${command} --schema ./.persimon/schema.prisma`;

const executeCommand = (command: string, verbose: boolean) => {
  execSync(command, verbose ? { stdio: "inherit" } : {});
};

export default async (params: StartArgs) => {
  try {
    const { verbose, fast } = params;

    loadEnv();

    if (!fast) {
      removeSync("./.persimon/dist");
      executeCommand("tsc", verbose);
    }

    const persimonParams: PersimonParams = {
      ...rc("persimon"),
      ...(process.env.PORT ? { port: parseInt(process.env.PORT, 10) } : {}),
      mock: params.mock,
    };

    const persimon = new Persimon(persimonParams);

    if (!fast) {
      await persimon.generatePrismaSchema().catch(console.error);

      executeCommand(getPrismaCommand("format"), verbose);

      copySync(
        "./node_modules/.prisma",
        "./node_modules/persimon/node_modules/.prisma",
        { overwrite: true }
      );

      executeCommand(getPrismaCommand("generate"), verbose);
    }

    await persimon.start().catch((e) => {
      console.error(e);
    });
  } catch (e) {
    console.error(e);
  }
};
