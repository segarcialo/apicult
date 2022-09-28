// const getPrismaCommand = (command: string) =>
//   `node ./node_modules/prisma/build ${command} --schema ./.persimon/schema.prisma`;
// `node ./node_modules/persimon/node_modules/prisma/build ${command} --schema ./.persimon/schema.prisma`;

import { existsSync } from "fs-extra";
import { resolve } from "path";

import { Persimon } from "../../classes/Persimon";
import executeCommand from "../utils/executeCommand";

const prismaPrimaryPath = "./node_modules/prisma/build";
const prismaSecondaryPath = "./node_modules/persimon/node_modules/prisma/build";

export interface ExecutePrismaCommandParams {
  command: string;
  verbose: boolean;
  persimon: Persimon;
}
export default function executePrismaCommand(
  params: ExecutePrismaCommandParams
) {
  const verbose = params.verbose || params.persimon.verbose;

  const prismaPath = existsSync(resolve(prismaSecondaryPath))
    ? resolve(prismaSecondaryPath)
    : resolve(prismaPrimaryPath);

  const command = `node ${prismaPath} ${params.command} --schema ${resolve(
    params.persimon.prismaSchemaFile
  )}`;

  executeCommand(command, verbose);
}
