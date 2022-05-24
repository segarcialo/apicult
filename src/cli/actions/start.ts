import { PersimonCliParameters } from "../";
import { Persimon } from "../../classes/Persimon";

export default async function start(
  persimon: Persimon,
  params: PersimonCliParameters,
  args: string[]
) {
  try {
    await persimon.start().catch((e) => {
      console.error(e);
    });
  } catch (e) {
    console.error(e);
  }
}
