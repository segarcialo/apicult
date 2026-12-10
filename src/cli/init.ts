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

  const apicult = new Apicult(params);

  await apicult.initialize();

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
    !oldPrismaSchema ||
    !newPrismaSchema ||
    oldPrismaSchema !== newPrismaSchema
  ) {
    const exitCode = await executePrismaCommand({
      apicult,
      verbose,
      command: "generate",
      args: [],
    });

    if (exitCode !== 0) {
      // Not fatal to keep previous behaviour, but the Prisma Client may be
      // outdated or missing. The schema hash is not saved so that the next
      // start tries to generate it again
      log.error(
        `\`prisma generate\` failed with exit code ${exitCode}. Prisma Client may be outdated or not generated`
      );
    }

    // If generation failed there may be nothing to copy
    if (existsSync(resolve(apicult.nodeModulesDir, ".prisma"))) {
      copyPrismaDotModulesFolder(apicult);
    }

    if (exitCode === 0) {
      writeFileSync(hashFilePath, newPrismaSchema);
    }
  }

  return apicult;
};
