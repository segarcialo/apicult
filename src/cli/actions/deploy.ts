import { PersimonCliParameters } from "../";
import { Persimon } from "../../classes/Persimon";
import executePrismaCommand from "../../lib/utils/executePrismaCommand";

export default async function deploy(
  persimon: Persimon,
  params: PersimonCliParameters,
  args: string[]
) {
  try {
    executePrismaCommand("migrate deploy", true);
  } catch (e) {
    console.error(e);
  }
}
