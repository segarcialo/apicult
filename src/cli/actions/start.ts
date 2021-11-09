// dependencies
import { execSync } from "child_process";
import { removeSync, copySync } from "fs-extra";
import rc from "rc";
import { config as loadEnv } from "dotenv";

// classes
import { Persimon } from "../../classes/Persimon";
import type { PersimonOptions } from "../../classes/Persimon";

const getPrismaCommand = (command: string) =>
  `node ./node_modules/persimon/node_modules/prisma/build ${command} --schema ./.persimon/schema.prisma`;

export default async (args?: string[]) => {
  try {
    loadEnv();

    removeSync("./.persimon/dist");

    execSync("tsc", { stdio: "inherit" });

    const persimonOptions: PersimonOptions = {
      ...rc("persimon"),
      ...(process.env.PORT ? { port: parseInt(process.env.PORT, 10) } : {}),
    };

    const persimon = new Persimon(persimonOptions);

    await persimon.generatePrismaSchema().catch();

    execSync(getPrismaCommand("format"), { stdio: "inherit" });

    copySync(
      "./node_modules/.prisma",
      "./node_modules/persimon/node_modules/.prisma",
      { overwrite: true }
    );

    execSync(getPrismaCommand("generate"), { stdio: "inherit" });

    await persimon.start().catch((e) => {
      console.error(e);
    });
  } catch (e) {
    console.error(e);
  }
};
