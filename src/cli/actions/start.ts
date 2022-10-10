import { Persimon } from "@/classes/Persimon";
import { PersimonCliParameters } from "@/cli";

export default async function start(
  persimon: Persimon,
  params: PersimonCliParameters,
  args: string[]
) {
  try {
    await persimon.start().catch((e) => {
      Persimon.log.error(e);
    });
  } catch (e) {
    Persimon.log.error(e);
  }
}
