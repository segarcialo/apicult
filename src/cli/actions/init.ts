// dependencies
import { existsSync, readFileSync, writeFileSync } from "fs";

import { PersimonCliParameters } from "../";
// classes
import { Persimon } from "../../classes/Persimon";
// utils
import executePrismaCommand, { prismaSchema } from "../../lib/prisma/executePrismaCommand";
import initDefaultPrismaSchema from "../../lib/prisma/initDefaultPrismaSchema";
import { hashFile } from "../../lib/utils/hash";
import transpile from "../../lib/utils/transpiler";

const hashFilePath = ".persimon/.md5";
const nodeModulesPrismaSchema = "node_modules/.prisma/client/schema.prisma";

export default async (params: PersimonCliParameters) => {
  const { verbose } = params;

  await transpile({ verbose });

  // Generate a default empty Prisma schema if Prisma schema does not exist
  if (!existsSync(prismaSchema)) {
    initDefaultPrismaSchema();
  }

  // Generate a Persimon client just to generate the Prisma schema
  const persimon = new Persimon(params);

  persimon.generatePrismaSchema();
  executePrismaCommand("format", verbose);

  let oldPrismaSchema: string = undefined;

  if (existsSync(hashFilePath)) {
    try {
      oldPrismaSchema = readFileSync(hashFilePath).toString();
    } catch {
      oldPrismaSchema = undefined;
    }
  }

  const newPrismaSchema = (await hashFile(prismaSchema)) || "";

  if (
    !existsSync(nodeModulesPrismaSchema) ||
    oldPrismaSchema !== newPrismaSchema
  ) {
    executePrismaCommand("generate", verbose);
    writeFileSync(hashFilePath, newPrismaSchema);
  }

  return persimon;
};
