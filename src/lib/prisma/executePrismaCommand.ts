// const getPrismaCommand = (command: string) =>
//   `node ./node_modules/prisma/build ${command} --schema ./.apicult/schema.prisma`;
// `node ./node_modules/apicult/node_modules/prisma/build ${command} --schema ./.apicult/schema.prisma`;

import { existsSync } from "fs-extra";
import { resolve } from "path";

import { Apicult } from "@/classes/Apicult";
import executeCommand from "@/lib/utils/executeCommand";

const prismaPrimaryPath = "./node_modules/prisma/build";
const prismaSecondaryPath = "./node_modules/apicult/node_modules/prisma/build";

export interface ExecutePrismaCommandParams {
  command: string;
  verbose: boolean;
  apicult: Apicult;
}
export default function executePrismaCommand(
  params: ExecutePrismaCommandParams
) {
  const prismaPath = existsSync(resolve(prismaSecondaryPath))
    ? resolve(prismaSecondaryPath)
    : resolve(prismaPrimaryPath);

  const command = `node "${prismaPath}" "${params.command}" --schema "${resolve(
    params.apicult.prismaSchemaFile
  )}"`;

  executeCommand(command, params.verbose);
}

export function existsPrismaFolder() {
  return (
    existsSync(resolve(prismaPrimaryPath)) &&
    existsSync(resolve(prismaSecondaryPath))
  );
}
