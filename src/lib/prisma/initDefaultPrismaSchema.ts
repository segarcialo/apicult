import { existsSync } from "fs";
import { copySync } from "fs-extra";
import { resolve } from "path";

import boilerplateSchemaFiles from "@/boilerplates/schemas";
import { Apicult } from "@/classes/Apicult";

export default function initDefaultPrismaSchema(apicult: Apicult) {
  const { postgresql: prismaSchemaFile } = boilerplateSchemaFiles;

  if (!existsSync(apicult.prismaSchemaFile)) {
    copySync(prismaSchemaFile, apicult.prismaSchemaFile, { recursive: true });

    const apicultPrismaSchemaFile = resolve(
      apicult.apicultNodeModulesDir,
      ".prisma/client/schema.prisma"
    );

    copySync(prismaSchemaFile, apicultPrismaSchemaFile, { recursive: true });
  }
}
