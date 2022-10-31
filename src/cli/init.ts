// dependencies
import { existsSync, readFileSync, writeFileSync } from "fs";
import { resolve } from "path";

// classes
import { Apicult, log } from "@/classes/Apicult";
import copyPrismaDotModulesFolder, {
  existsDotPrismaFolder,
  isPrismaClientInitialized,
} from "@/lib/prisma/copyPrismaModulesFolder";
// utils
import executePrismaCommand, { existsPrismaFolder } from "@/lib/prisma/executePrismaCommand";
import { hashFile } from "@/lib/utils/hash";

import { ApicultCliParameters } from "./";

// const nodeModulesPrismaSchema = "node_modules/.prisma/client/schema.prisma";

export default async (params: ApicultCliParameters) => {
  const { verbose } = params;

  // Initialize a Apicult client just to generate the Prisma schema
  // and to get folder directories to transpilate user's code
  const apicult = new Apicult(params);

  await apicult.initialize();

  log.debug(`# of models = ${apicult.models.length}`);
  log.debug(`# of controllers = ${apicult.controllers.length}`);
  log.debug(`# of cron jobs = ${apicult.cronJobs.length}`);
  log.debug(`# of rest endpoints = ${apicult.restEndpoints.length}`);
  log.debug(`# of policies = ${apicult.policies.length}`);
  log.debug(`# of seeds = ${apicult.seeds.length}`);
  log.debug(`# of structs = ${apicult.structs.length}`);
  log.debug(`# of scalars = ${apicult.scalars.length}`);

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
    !existsPrismaFolder() ||
    !existsDotPrismaFolder(apicult) ||
    !isPrismaClientInitialized(apicult) ||
    oldPrismaSchema !== newPrismaSchema
  ) {
    executePrismaCommand({ apicult, verbose, command: "generate" });
    copyPrismaDotModulesFolder(apicult);

    writeFileSync(hashFilePath, newPrismaSchema);
  }

  return apicult;
};
