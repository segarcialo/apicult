import { copyFileSync, existsSync } from "fs";
import { resolve } from "path";

import { Persimon } from "../../classes/Persimon";

const prismaSchemaFile = resolve(
  __dirname,
  "../../../boilerplates/schemas/postgresql.prisma"
);

export default function initDefaultPrismaSchema(persimon: Persimon) {
  if (!existsSync(persimon.prismaSchemaFile)) {
    copyFileSync(prismaSchemaFile, persimon.prismaSchemaFile);

    const persimonPrismaSchemaFile = resolve(
      persimon.persimonNodeModulesDir,
      ".prisma/client/schema.prisma"
    );

    copyFileSync(prismaSchemaFile, persimonPrismaSchemaFile);
  }
}
