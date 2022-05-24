import { PersimonCliParameters } from "../";
import { Persimon } from "../../classes/Persimon";
import executePrismaCommand from "../../lib/utils/executePrismaCommand";

export default async function migrate(
  persimon: Persimon,
  params: PersimonCliParameters,
  args: string[]
) {
  executePrismaCommand("migrate dev", true);
}
