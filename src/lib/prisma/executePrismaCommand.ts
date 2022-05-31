// const getPrismaCommand = (command: string) =>
//   `node ./node_modules/prisma/build ${command} --schema ./.persimon/schema.prisma`;
// `node ./node_modules/persimon/node_modules/prisma/build ${command} --schema ./.persimon/schema.prisma`;

import { copySync, existsSync } from "fs-extra";
import { resolve } from "path";

import executeCommand from "../utils/executeCommand";

const prismaPrimaryPath = "./node_modules/prisma/build";
const prismaSecondaryPath = "./node_modules/persimon/node_modules/prisma/build";
export const prismaSchema = "./.persimon/schema.prisma";

export default function executePrismaCommand(
  command: string,
  verbose: boolean = false
) {
  const prismaPath = existsSync(resolve(prismaSecondaryPath))
    ? resolve(prismaSecondaryPath)
    : resolve(prismaPrimaryPath);

  executeCommand(
    `node ${prismaPath} ${command} --schema ${resolve(prismaSchema)}`,
    verbose
  );

  if (command === "generate") {
    copySync(
      "./node_modules/.prisma",
      "./node_modules/persimon/node_modules/.prisma",
      { overwrite: true }
    );
  }
}
