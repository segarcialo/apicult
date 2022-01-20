import { copyFileSync } from "fs";
import { resolve } from "path";

const tsConfigFile = resolve(__dirname, "../../../boilerplates/tsconfig.json");

export default function initDefaultPrismaSchema() {
  copyFileSync(tsConfigFile, resolve("tsconfig.json"));
}
