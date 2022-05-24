import { copyFileSync, existsSync, mkdirSync } from "fs";
import { resolve } from "path";

const prismaSchemaFile = resolve(
  __dirname,
  "../../../boilerplates/schema.prisma"
);

export default function initDefaultPrismaSchema() {
  if (!existsSync(".persimon")) {
    mkdirSync(".persimon");
  }

  copyFileSync(prismaSchemaFile, resolve(".persimon/schema.prisma"));
}
