// dependencies
import { existsSync, readFileSync, writeFileSync } from "fs";
import { resolve } from "path";

// classes
import { Persimon } from "@/classes/Persimon";
import copyPrismaModulesFolder from "@/lib/prisma/copyPrismaModulesFolder";
// utils
import executePrismaCommand from "@/lib/prisma/executePrismaCommand";
import { hashFile } from "@/lib/utils/hash";

import { PersimonCliParameters } from "./";

const nodeModulesPrismaSchema = "node_modules/.prisma/client/schema.prisma";

export default async (params: PersimonCliParameters) => {
  const { verbose } = params;

  // Initialize a Persimon client just to generate the Prisma schema
  // and to get folder directories to transpilate user's code
  const persimon = new Persimon(params);

  await persimon.initialize();

  if (verbose) {
    Persimon.log.debug(`# of models = ${persimon.models.length}`);
    Persimon.log.debug(`# of controllers = ${persimon.controllers.length}`);
    Persimon.log.debug(`# of cron jobs = ${persimon.cronJobs.length}`);
    Persimon.log.debug(
      `# of rest endpoints = ${persimon.restEndpoints.length}`
    );
    Persimon.log.debug(`# of policies = ${persimon.policies.length}`);
    Persimon.log.debug(`# of seeds = ${persimon.seeds.length}`);
    Persimon.log.debug(`# of structs = ${persimon.structs.length}`);
    Persimon.log.debug(`# of scalars = ${persimon.scalars.length}`);
  }

  const hashFilePath = resolve(persimon.distDir, ".md5");
  let oldPrismaSchema: string = undefined;

  if (existsSync(hashFilePath)) {
    try {
      oldPrismaSchema = readFileSync(hashFilePath).toString();
    } catch {
      oldPrismaSchema = undefined;
    }
  }

  const newPrismaSchema = (await hashFile(persimon.prismaSchemaFile)) || "";

  if (
    !existsSync(nodeModulesPrismaSchema) ||
    oldPrismaSchema !== newPrismaSchema
  ) {
    executePrismaCommand({ persimon, verbose, command: "generate" });
    copyPrismaModulesFolder(persimon);

    writeFileSync(hashFilePath, newPrismaSchema);
  }

  return persimon;
};
