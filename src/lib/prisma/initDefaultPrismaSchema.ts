import { copyFileSync, existsSync } from "fs";
import { resolve } from "path";

import boilerplateSchemaFiles from "@/boilerplates/schemas";
import { Persimon } from "@/classes/Persimon";

export default function initDefaultPrismaSchema(persimon: Persimon) {
  const { postgresql: prismaSchemaFile } = boilerplateSchemaFiles;

  if (!existsSync(persimon.prismaSchemaFile)) {
    copyFileSync(prismaSchemaFile, persimon.prismaSchemaFile);

    const persimonPrismaSchemaFile = resolve(
      persimon.persimonNodeModulesDir,
      ".prisma/client/schema.prisma"
    );

    copyFileSync(prismaSchemaFile, persimonPrismaSchemaFile);
  }
}
