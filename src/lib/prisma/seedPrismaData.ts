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
        model: model,
        data: sanitizedData,
        options: model.seedOptions,
        after: reduce(
          model.attributes,
          (memo2, attribute) => {
            if (attribute.type === "model") {
              memo2.push(attribute.foreignModel.name);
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
    return includes(prev.after, curr.model.name) ? 1 : -1;
  });
  const db = persimon.context.db as any;

  for (let i = 0; i < seeds.length; i++) {
    const seed = seeds[i];

    if (seed.options.drop) {
      await db[seed.model.singularName].deleteMany();
    }

    await db[seed.model.singularName].createMany({
      data: seed.data,
      skipDuplicates: seed.options.skipDuplicates,
    });

    const primaryKey = seed.model.attributes[seed.model.primaryKey];

    if (primaryKey.autoIncrement) {
      // Reset table PostgreSQL sequence ID so there are no overlaps
      await db.$queryRawUnsafe(
        `SELECT pg_catalog.setval(pg_get_serial_sequence('${seed.model.tableName}', '${primaryKey.columnName}'), coalesce(MAX("${primaryKey.columnName}"), 0) + 1, false) FROM "${seed.model.tableName}"`
      );
    }
  }
}
