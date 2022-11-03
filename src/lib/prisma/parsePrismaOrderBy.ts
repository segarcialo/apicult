import { includes, initial, isEmpty, last, map } from "lodash";

import type { Model } from "@/classes/Model";

export default function parsePrismaOrderBy(model: Model<any>, sort: string) {
  if (isEmpty(sort)) {
    return [
      {
        [model.primaryKey]: "asc",
      },
    ];
  }

  return map(sort, (sortItem) => {
    let sortKey = model.primaryKey;
    let sortDir = "asc";

    if (includes(["asc", "desc"], sortItem)) {
      sortDir = sortItem;
    } else if (sortItem) {
      sortDir = last(sortItem.split("_"));
      sortKey = initial(sortItem.split("_")).join("_");

      const attribute = model.attributes[sortKey];

      if (attribute.type === "model") {
        sortKey = attribute.foreignAttributeName;
      }
    }

    return { [sortKey]: sortDir.toLowerCase() };
  });
}
