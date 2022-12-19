import { inputObjectType } from "nexus";

import { Scalar } from "@/classes/Scalar";

const NUMBER_REGEXP = /^[0-9]+$/;

export default new Scalar({
  apicultType: "integer",

  nexusType: "Int",

  nexusFilterType: inputObjectType({
    name: "IntegerFilterInput",
    description: "Possible advanced filters for an Int value",
    definition(t) {
      t.nullable.int("equals", {
        description: "Checks if value equals a given value",
      });
      t.nullable.int("notEquals", {
        description: "Checks if value does not equal a given value",
      });
      t.nullable.int("greaterThan", {
        description: "Checks if value is greater than a given value",
      });
      t.nullable.int("greaterThanOrEqual", {
        description: "Checks if value is greater than or equal a given value",
      });
      t.nullable.int("lowerThan", {
        description: "Checks if value is lower than a given value",
      });
      t.nullable.int("lowerThanOrEqual", {
        description: "Checks if value is lower than or equal a given value",
      });
      t.nullable.list.int("in", {
        description: "Checks if value is contained in a given array",
      });
      t.nullable.list.int("notIn", {
        description: "Checks if value is not contained in a given array",
      });
    },
  }),

  nexusFilterArrayType: inputObjectType({
    name: "IntegerArrayFilterInput",
    description: "Possible advanced filters for a Integer[] value",
    definition(t) {
      t.nullable.int("has", {
        description: "Checks if the array has a given value",
      });
      t.nullable.list.int("hasEvery", {
        description: "Checks if the array has all given values",
      });
      t.nullable.list.int("hasSome", {
        description: "Checks if the array has any of the given values",
      });
      t.nullable.list.int("equals", {
        description: "Checks if the array is exactly as the given array",
      });
      t.nullable.boolean("isEmpty", {
        description: "Checks if the array is empty",
      });
      t.nullable.boolean("isSet", {
        description: "Checks if the array is not a `undefined` or `null`",
      });
    },
  }),

  prismaType: "Int",

  prismaFilters: {
    equals: "equals",
    notEquals: "equals",
    greaterThan: "gt",
    greaterThanOrEqual: "gte",
    lowerThan: "lt",
    lowerThanOrEqual: "lte",
    in: "in",
    notIn: "in",
    has: "has",
    hasEvery: "hasEvery",
    hasSome: "hasSome",
    isEmpty: "isEmpty",
    isSet: "isSet",
  },

  openApiType: "integer",

  openApiFormat: "int32",

  sortable: true,

  fallback: 0,

  example: 10,

  validate(value) {
    return typeof value === "number";
  },

  parse(value) {
    if (!NUMBER_REGEXP.test(value)) {
      return undefined;
    }

    return parseInt(value) || undefined;
  },
});
