import { copyFileSync, existsSync } from "fs";
import { resolve } from "path";

import boilerplateSchemaFiles from "@/boilerplates/schemas";
import { Apicult } from "@/classes/Apicult";

export default function initDefaultPrismaSchema(apicult: Apicult) {
  const { postgresql: prismaSchemaFile } = boilerplateSchemaFiles;

  if (!existsSync(apicult.prismaSchemaFile)) {
    copyFileSync(prismaSchemaFile, apicult.prismaSchemaFile);

    const apicultPrismaSchemaFile = resolve(
      apicult.apicultNodeModulesDir,
      ".prisma/client/schema.prisma"
    );

    copyFileSync(prismaSchemaFile, apicultPrismaSchemaFile);
  }
}
