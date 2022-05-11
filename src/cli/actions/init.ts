// dependencies
import { existsSync, writeFileSync } from "fs";
import { resolve } from "path";

import initDefaultPrismaSchema from "../../lib/prisma/initDefaultPrismaSchema";
// utils
import executePrismaCommand, { prismaSchema } from "../../lib/utils/executePrismaCommand";
import { hashFile } from "../../lib/utils/hash";

// classes
import type { PersimonParameters } from "../../classes/Persimon";

const hashFilePath = ".persimon/.md5";
const nodeModulesPrismaSchema = "node_modules/.prisma/client/schema.prisma";

export default async (params: PersimonParameters) => {
  const oldPrismaSchema = params.prismaSchema;

  // Generate a default empty Prisma schema if Prisma schema does not exist
  if (!existsSync(prismaSchema)) {
    initDefaultPrismaSchema();
  }

  // Generate a new Prisma client
  if (!params.fast) {
    const newPrismaSchema = (await hashFile(prismaSchema)) || "";

    if (
      !existsSync(nodeModulesPrismaSchema) ||
      oldPrismaSchema !== newPrismaSchema
    ) {
      executePrismaCommand("generate", params.verbose);
      params.prismaSchema = newPrismaSchema;
      writeFileSync(hashFilePath, newPrismaSchema);
    }
  }

  return params;
};
