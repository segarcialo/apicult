import { existsSync, readFileSync, writeFileSync } from "fs";
import { resolve } from "path";

// classes
import { Apicult } from "@/classes/Apicult";
// utils
import executePrismaCommand from "@/lib/prisma/executePrismaCommand";
import { linkPrismaFolders } from "@/lib/prisma/prismaFolders";
import { hashFile } from "@/lib/utils/hash";

import { ApicultCliParameters } from "./";

// const nodeModulesPrismaSchema = "node_modules/.prisma/client/schema.prisma";

export default async (params: ApicultCliParameters) => {
  const { verbose } = params;

  const apicult = new Apicult(params);

  await apicult.initialize();

  linkPrismaFolders(apicult);

  const hashFilePath = resolve(apicult.distDir, ".md5");
  let oldPrismaSchema: string = undefined;

  if (existsSync(hashFilePath)) {
    try {
      oldPrismaSchema = readFileSync(hashFilePath).toString();
    } catch {
      oldPrismaSchema = undefined;
    }
  }

  const newPrismaSchema = (await hashFile(apicult.prismaSchemaFile)) || "";

  if (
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

    writeFileSync(hashFilePath, newPrismaSchema);
  }

  return apicult;
};
