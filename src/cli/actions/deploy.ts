import { PersimonCliParameters } from "../";
import { Persimon } from "../../classes/Persimon";
import executePrismaCommand from "../../lib/prisma/executePrismaCommand";

export default async function deploy(
  persimon: Persimon,
  params: PersimonCliParameters,
  args: string[]
) {
  try {
    executePrismaCommand({
      command: "migrate deploy",
      persimon,
      verbose: true,
    });
  } catch (e) {
    console.error(e);
  }
}
