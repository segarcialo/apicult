import { PersimonCliParameters } from "../";
import { Persimon } from "../../classes/Persimon";
import executePrismaCommand from "../../lib/utils/executePrismaCommand";

export default async function prisma(
  persimon: Persimon,
  params: PersimonCliParameters,
  args: string[]
) {
  try {
    executePrismaCommand(args.join(" "), true);
  } catch (e) {
    console.error(e);
  }
}
