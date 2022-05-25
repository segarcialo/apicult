import { PersimonCliParameters } from "../";
import { Persimon } from "../../classes/Persimon";
import executePrismaCommand from "../../lib/utils/executePrismaCommand";

export default async function patch(
  persimon: Persimon,
  params: PersimonCliParameters,
  args: string[]
) {
  try {
    executePrismaCommand("migrate dev", true);
  } catch (e) {
    console.error(e);
  }
}
