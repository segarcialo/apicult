import { inputObjectType } from "nexus";
import { each, isEmpty, reduce, startsWith, merge, has } from "lodash";
import pascalCase from "../utils/pascalCase";
import { isMoment } from "moment";

import type { Moment } from "moment";
import type { Model } from "../classes/Model";

// Definitions set in ./staticTypes.ts
const filterInputTypes: Record<string, string> = {
  string: "StringFilterInput",
  integer: "NumberFilterInput",
  datetime: "DateTimeFilterInput",
};

export const getFilterInputType = (model: Model) =>
  inputObjectType({
    name: pascalCase(`${model.name}_filter_input`),
    description: `Possible filters for filtering ${model.name} results`,
    definition(t) {
      // TODO
      // Mapear cada atributo para devolver filtros para String, Number, Boolean y DateTime
      // Para foreignModels, mirar el primaryKey

      each(model.attributes, (attribute) => {
        if (attribute.type === "boolean") {
          t.nullable.boolean(attribute.name, {
            description: `Filters records where ${attribute.name} equals a given boolean`,
          });
          return;
        }

        let filterAttributeInputType =
          filterInputTypes[attribute.type.toLowerCase()];

        if (filterAttributeInputType) {
          t.nullable.field({
            name: attribute.name,
            description: `Filters records where ${attribute.name} meets certain parameters`,
            type: filterAttributeInputType,
          });

          return;
        }

        if (attribute.type === "model") {
          filterAttributeInputType =
            filterInputTypes[
              attribute.foreignModelPrimaryKey.type.toLowerCase()
            ];

          if (filterAttributeInputType) {
            t.nullable.field({
              name: attribute.name,
              description: `Filters records where ${attribute.foreignModel.name}.${attribute.foreignModelPrimaryKey.name} meets certain parameters`,
              type: filterAttributeInputType,
            });
          }
        }
      });
    },
  });

const prismaCriteriaMapping: Record<string, Record<string, string>> = {
  string: {
    equals: "equals",
    notEquals: "equals",
    in: "in",
    notIn: "in",
    contains: "contains",
    notContains: "contains",
    startsWith: "startsWith",
    notStartsWith: "startsWith",
    endsWith: "endsWith",
    notEndsWith: "endsWith",
  },
  integer: {
    equals: "equals",
    notEquals: "equals",
    biggerThan: "bt",
    biggerThanOrEqual: "bte",
    lowerThan: "lt",
    lowerThanOrEqual: "lte",
  },
  datetime: {
    equals: "equals",
    notEquals: "equals",
    before: "lt",
    after: "gt",
    beforeOrEqual: "gte",
    afterOrEqual: "bte",
  },
};

const prismaValueMapping: Record<string, any> = {
  string: (input: string) => input,
  integer: (input: number) => input,
  datetime: (input: Moment) =>
    !isMoment(input) || !input.isValid ? null : input.toDate(),
};

export const toPrismaWhere = (
  model: Model,
  filters: any,
  insensitive: boolean = true
) => {
  if (isEmpty(filters)) {
    return undefined;
  }

  return reduce(
    filters,
    (memo, filter, attributeName) => {
      const attribute = model.attributes[attributeName];

      let fieldName = attribute.name;
      let fieldType = attribute.type;

      if (attribute.type === "boolean") {
        return {
          ...memo,
          [fieldName]: filter,
        };
      }

      if (attribute.type === "model") {
        fieldName = attribute.foreignFieldName;
        fieldType = attribute.foreignModelPrimaryKey.type;
      }

      if (!has(prismaCriteriaMapping, fieldType)) {
        return memo;
      }

      return reduce(
        filter,
        (memoItem: any, value, criteria) => {
          const prismaFilter = {
            [fieldName]: {
              ...(memoItem[fieldName] || {}),
              ...(insensitive && fieldType === "string"
                ? { mode: "insensitive" }
                : {}),
              [prismaCriteriaMapping[fieldType][criteria]]:
                prismaValueMapping[fieldType](value),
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
