import { existsSync } from "fs-extra";
import { resolve } from "node:path";

import { Apicult } from "@/classes/Apicult";
import executeCommand from "@/lib/utils/executeCommand";

const prismaPrimaryPath = "./node_modules/prisma/build";
const prismaSecondaryPath = "./node_modules/apicult/node_modules/prisma/build";

export interface ExecutePrismaCommandParams {
  command: string;
  args: string[];
  verbose: boolean;
  apicult: Apicult;
}
export default async function executePrismaCommand(
  params: ExecutePrismaCommandParams
) {
  const prismaPath = existsSync(resolve(prismaPrimaryPath))
    ? resolve(prismaPrimaryPath)
    : resolve(prismaSecondaryPath);

  const command = [
    prismaPath,
    ...params.command.split(" "),
    ...params.args,
    "--schema",
    resolve(params.apicult.prismaSchemaFile),
  ];

  await params.apicult.startPrismaMirrorServer();

  await executeCommand({
    command,
    apicult: params.apicult,
    verbose: params.verbose,
    name: params.command,
  });

  await params.apicult.stopPrismaMirrorServer();
}

export function existsPrismaFolder() {
  return (
    existsSync(resolve(prismaPrimaryPath)) &&
    existsSync(resolve(prismaSecondaryPath))
  );
}
