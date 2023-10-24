import { existsSync, readFileSync, writeFileSync } from "fs-extra";

// classes
import { Apicult } from "@/classes/Apicult";
import { hashFile } from "@/lib/crypto/hash";
// utils
import executePrismaCommand from "@/lib/prisma/executePrismaCommand";
import {
  isPrismaClientInitialized,
  linkPrismaFolders,
} from "@/lib/prisma/prismaFolders";

import { ApicultCliParameters } from "./";

// const nodeModulesPrismaSchema = "node_modules/.prisma/client/schema.prisma";

export default async function init(params: ApicultCliParameters) {
  const { verbose } = params;
  const apicult = new Apicult(params);
  await apicult.initialize();

  linkPrismaFolders(apicult);

  let oldPrismaSchema: string = undefined;

  if (existsSync(apicult.hashFile)) {
    try {
      oldPrismaSchema = readFileSync(apicult.hashFile).toString();
    } catch {
      oldPrismaSchema = undefined;
    }
  }

  const newPrismaSchema = (await hashFile(apicult.prismaSchemaFile)) || "";

  if (
    !isPrismaClientInitialized(apicult) ||
    !oldPrismaSchema ||
    !newPrismaSchema ||
    oldPrismaSchema !== newPrismaSchema
  ) {
    await executePrismaCommand({
      apicult,
      verbose,
      command: "generate",
      args: [],
    });

    writeFileSync(apicult.hashFile, newPrismaSchema);
    return undefined;
  }

  return apicult;
}
