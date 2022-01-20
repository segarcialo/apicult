import { copyFileSync } from "fs";
import { resolve } from "path";

const prismaSchemaFile = resolve(
  __dirname,
  "../../../boilerplates/schema.prisma"
);

export default function initDefaultPrismaSchema() {
  copyFileSync(prismaSchemaFile, resolve(".persimon/schema.prisma"));
}
