import { isEmpty, map, includes, initial, last } from "lodash";
import type { PersimonModel } from "../../classes/Model";

export default (model: PersimonModel, sort: string) => {
  if (isEmpty(sort)) {
    return {
      [model.primaryKey]: "asc",
    };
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
};
