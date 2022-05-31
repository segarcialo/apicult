import { trim } from "lodash";

import { PersimonCliParameters } from "../";
import { Persimon } from "../../classes/Persimon";
import executePrismaCommand from "../../lib/prisma/executePrismaCommand";

export default async function patch(
  persimon: Persimon,
  params: PersimonCliParameters,
  args: string[]
) {
  const commandParams = params?.createOnly ? "--create-only" : "";
  try {
    executePrismaCommand(trim(`migrate dev ${commandParams}`), true);
  } catch (e) {
    console.error(e);
  }
}
