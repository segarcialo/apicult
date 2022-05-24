// dependencies
import { existsSync, writeFileSync } from "fs";
import { resolve } from "path";

import { PersimonCliParameters } from "../";
// classes
import { Persimon } from "../../classes/Persimon";
import initDefaultPrismaSchema from "../../lib/prisma/initDefaultPrismaSchema";
// utils
import executePrismaCommand, { prismaSchema } from "../../lib/utils/executePrismaCommand";
import { hashFile } from "../../lib/utils/hash";

const hashFilePath = ".persimon/.md5";
const nodeModulesPrismaSchema = "node_modules/.prisma/client/schema.prisma";

export default async (
  persimon: Persimon,
  params: PersimonCliParameters,
  args: string[]
) => {
  const { prismaSchema: oldPrismaSchema, verbose, fast } = params;

  // Generate a default empty Prisma schema if Prisma schema does not exist
  if (!existsSync(prismaSchema)) {
    initDefaultPrismaSchema();
  }

  // Generate a new Prisma client
  if (!fast) {
    // Create a full Persimon instance
    persimon.generatePrismaSchema();
    executePrismaCommand("format", verbose);

    const newPrismaSchema = (await hashFile(prismaSchema)) || "";

    if (
      !existsSync(nodeModulesPrismaSchema) ||
      oldPrismaSchema !== newPrismaSchema
    ) {
      executePrismaCommand("generate", verbose);
      writeFileSync(hashFilePath, newPrismaSchema);
    }
  }

  return params;
};
