import { isEmpty, reduce, merge, startsWith } from "lodash";

import type { PersimonModel } from "../../classes/Model";

export default (model: PersimonModel, filters: any, insensitive: boolean) => {
  if (isEmpty(filters)) {
    return undefined;
  }

  return reduce(
    filters,
    (memo, filter, attributeName) => {
      const attribute = model.attributes[attributeName];

      let fieldName = attribute.name;
      let fieldType = attribute.type;
      let prismaFilters = attribute.scalar.prismaFilters;

      if (attribute.type === "model") {
        fieldName = attribute.foreignAttributeName;
        fieldType = attribute.foreignModelPrimaryKey.type;
        prismaFilters = attribute.foreignModelPrimaryKey.scalar.prismaFilters;
      }

      if (!prismaFilters) {
        return memo;
      }

      return reduce(
        filter,
        (memoItem: any, value, criteria) => {
          if (!prismaFilters[criteria]) {
            return;
          }

          const serializedValue = attribute.scalar.nexusTypeDef
            ? attribute.scalar.nexusTypeDef.value.serialize(value)
            : value;

          const prismaFilter = {
            [fieldName]: {
              ...(memoItem[fieldName] || {}),
              ...(insensitive && fieldType === "string"
                ? { mode: "insensitive" }
                : {}),
              [prismaFilters[criteria]]: serializedValue,
            },
          };

          return startsWith(criteria, "not")
            ? merge(memoItem, {
                NOT: prismaFilter,
              })
            : merge(memoItem, prismaFilter);
        },
        memo
      );
    },
    {}
  );
};
