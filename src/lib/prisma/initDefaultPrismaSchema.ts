import { copySync } from "fs-extra";
import { existsSync } from "node:fs";
import { resolve } from "node:path";

import boilerplateSchemaFiles from "@/boilerplates/schemas";
import { Apicult } from "@/classes/Apicult";

export default function initDefaultPrismaSchema(apicult: Apicult) {
  const { postgresql: defaultPrismaSchemaFile } = boilerplateSchemaFiles;

  if (!existsSync(apicult.prismaSchemaFile)) {
    copySync(defaultPrismaSchemaFile, apicult.prismaSchemaFile, {
      recursive: true,
    });

    const apicultPrismaSchemaFile = resolve(
      apicult.apicultNodeModulesDir,
      ".prisma/client/schema.prisma"
    );

    copySync(defaultPrismaSchemaFile, apicultPrismaSchemaFile, {
      recursive: true,
    });
  }
}
