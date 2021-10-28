// dependencies
import { execSync } from "child_process";
import { removeSync, copySync } from "fs-extra";

// classes
import { Persimon } from "../../classes/Persimon";

const getPrismaCommand = (command: string) =>
  `node ./node_modules/persimon/node_modules/prisma/build ${command} --schema ./.persimon/schema.prisma`;

export default async (args?: string[]) => {
  removeSync("./.persimon/dist");

  execSync("tsc");

  const persimon = new Persimon();

  await persimon.generatePrismaSchema().catch();

  execSync(getPrismaCommand("format"));

  copySync(
    "./node_modules/.prisma",
    "./node_modules/persimon/node_modules/.prisma",
    { overwrite: true }
  );

  execSync(getPrismaCommand("generate"));

  await persimon.start();
};
