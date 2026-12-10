import { existsSync } from "fs-extra";
import { resolve } from "path";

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
  const prismaPath = existsSync(resolve(prismaSecondaryPath))
    ? resolve(prismaSecondaryPath)
    : resolve(prismaPrimaryPath);

  const command = [
    prismaPath,
    // `apicult prisma` passes an empty command: filter it out,
    // otherwise Prisma receives `""` as command and fails with `Unknown command ""`
    ...params.command.split(" ").filter(Boolean),
    ...params.args,
    "--schema",
    resolve(params.apicult.prismaSchemaFile),
  ];

  await params.apicult.startPrismaMirrorServer();

  try {
    // Exit code of the Prisma CLI (0 = success)
    return await executeCommand({
      command,
      apicult: params.apicult,
      verbose: params.verbose,
    });
  } finally {
    await params.apicult.stopPrismaMirrorServer();
  }
}

export function existsPrismaFolder() {
  return (
    existsSync(resolve(prismaPrimaryPath)) &&
    existsSync(resolve(prismaSecondaryPath))
  );
}
