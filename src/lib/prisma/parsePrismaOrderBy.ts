import { flatten, isEmpty } from "@/lib/utils/lodash";

import type { Model } from "@/classes/Model";

export default function parsePrismaOrderBy(
  model: Model<any>,
  sort: string | string[]
) {
  const sortArray = flatten<string>([sort]);

  if (isEmpty(sortArray)) {
    return [
      {
        [model.primaryKey]: "asc",
      },
    ];
  }

  return sortArray.map((sortItem) => {
    let sortKey = model.primaryKey;
    let sortDir = "asc";

    if (["asc", "desc"].includes(sortItem)) {
      sortDir = sortItem;
    } else if (sortItem) {
      sortDir = sortItem.split("_").slice(-1)[0];
      sortKey = sortItem.split("_").slice(0, -1).join("_");

      const attribute = model.attributes[sortKey];

      if (attribute.type === "model") {
        sortKey = attribute.foreignAttributeName;
      }
    }

    return { [sortKey]: sortDir.toLowerCase() };
  });
}
