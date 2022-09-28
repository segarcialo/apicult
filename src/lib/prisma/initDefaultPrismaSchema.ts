import { copyFileSync, existsSync } from "fs";
import { resolve } from "path";

import { Persimon } from "../../classes/Persimon";

const prismaSchemaFile = resolve(
  __dirname,
  "../../../boilerplates/prisma/postgresql.prisma"
);

export default function initDefaultPrismaSchema(persimon: Persimon) {
  if (!existsSync(persimon.prismaSchemaFile)) {
    copyFileSync(prismaSchemaFile, persimon.prismaSchemaFile);
  }
}
