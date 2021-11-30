import { reduce, isArray, compact, map, isEmpty, includes } from "lodash";

import type { Persimon } from "../../classes/Persimon";
import type { PersimonModelSeed } from "../../classes/Model";

export default async function seedPrismaData(persimon: Persimon) {
  const seeds = reduce(
    persimon.models,
    (memo: PersimonModelSeed[], model) => {
      if (!model.seeds || !isArray(model.seeds)) {
        return memo;
      }

      const sanitizedData = compact(
        map(model.seeds, (seed) => {
          try {
            return model.parsePrismaModel(seed);
          } catch {
            return null;
          }
        })
      );

      if (isEmpty(sanitizedData)) {
        return memo;
      }

      const seed: PersimonModelSeed = {
        model: model.singularName,
        data: sanitizedData,
        options: model.seedOptions,
        after: reduce(
          model.attributes,
          (memo2, attribute) => {
            if (attribute.type === "model") {
              memo2.push(attribute.foreignModel.singularName);
            }
            return memo2;
          },
          []
        ),
      };

      memo.push(seed);

      return memo;
    },
    []
  ).sort((prev, curr) => {
    return includes(prev.after, curr.model) ? 1 : -1;
  });
  const db = persimon.context.db as any;

  for (let i = 0; i < seeds.length; i++) {
    const seed = seeds[i];

    if (seed.options.drop) {
      await db[seed.model].deleteMany();
    }

    await db[seed.model].createMany({
      data: seed.data,
      skipDuplicates: seed.options.skipDuplicates,
    });
  }
}
