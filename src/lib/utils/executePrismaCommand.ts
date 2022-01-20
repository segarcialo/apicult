// const getPrismaCommand = (command: string) =>
//   `node ./node_modules/prisma/build ${command} --schema ./.persimon/schema.prisma`;
// `node ./node_modules/persimon/node_modules/prisma/build ${command} --schema ./.persimon/schema.prisma`;

import { resolve } from "path";
import { existsSync } from "fs";
import executeCommand from "./executeCommand";

const prismaPrimaryPath = "./node_modules/prisma/build";
const prismaSecondaryPath = "./node_modules/persimon/node_modules/prisma/build";
export const prismaSchema = "./.persimon/schema.prisma";

export default function (command: string, verbose: boolean = false) {
  const prismaPath = existsSync(resolve(prismaSecondaryPath))
    ? resolve(prismaSecondaryPath)
    : resolve(prismaPrimaryPath);

  return executeCommand(
    `node ${prismaPath} ${command} --schema ${resolve(prismaSchema)}`
  );
}
