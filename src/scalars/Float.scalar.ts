import { inputObjectType } from "nexus";

import { Scalar } from "@/classes/Scalar";

const FLOAT_REGEXP = /^[+-]?([0-9]*[.])?[0-9]+$/;

export default new Scalar({
  apicultType: "float",

  nexusType: "Float",

  nexusFilterType: inputObjectType({
    name: "FloatFilterInput",
    description: "Possible advanced filters for a Float value",
    definition(t) {
      t.nullable.float("equals", {
        description: "Checks if value equals a given value",
      });
      t.nullable.float("notEquals", {
        description: "Checks if value does not equal a given value",
      });
      t.nullable.float("greaterThan", {
        description: "Checks if value is greater than a given value",
      });
      t.nullable.float("greaterThanOrEqual", {
        description: "Checks if value is greater than or equal a given value",
      });
      t.nullable.float("lowerThan", {
        description: "Checks if value is lower than a given value",
      });
      t.nullable.float("lowerThanOrEqual", {
        description: "Checks if value is lower than or equal a given value",
      });
      t.nullable.list.float("in", {
        description: "Checks if value is contained in a given array",
      });
      t.nullable.list.float("notIn", {
        description: "Checks if value is not contained in a given array",
      });
    },
  }),

  nexusFilterArrayType: inputObjectType({
    name: "FloatArrayFilterInput",
    description: "Possible advanced filters for a Float[] value",
    definition(t) {
      t.nullable.float("has", {
        description: "Checks if the array has a given value",
      });
      t.nullable.list.float("hasEvery", {
        description: "Checks if the array has all given values",
      });
      t.nullable.list.float("hasSome", {
        description: "Checks if the array has any of the given values",
      });
      t.nullable.list.float("equals", {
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

  prismaType: "Float",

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

  openApiType: "number",

  openApiFormat: "float",

  sortable: true,

  fallback: 0,

  example: 12.345,

  validate(value) {
    return typeof value === "number";
  },

  parse(value) {
    if (!FLOAT_REGEXP.test(value)) {
      return undefined;
    }

    return parseFloat(value) || undefined;
  },
});
