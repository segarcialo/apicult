import { BigIntResolver } from "graphql-scalars";
import { inputObjectType } from "nexus";

import { Scalar } from "@/classes/Scalar";

const BIG_INT_REGEXP = /^[+-]?([0-9]*[.])?[0-9]+$/;

export default new Scalar({
  apicultType: "bigint",

  // https://github.com/Urigo/graphql-scalars/blob/master/src/scalars/BigInt.ts
  nexusType: BigIntResolver,

  nexusFilterType: inputObjectType({
    name: "BigIntFilterInput",
    description: "Possible advanced filters for a BigInt value",
    definition(t) {
      t.nullable.field({
        name: "equals",
        type: "BigInt",
        description: "Checks if value equals a given value",
      });
      t.nullable.field({
        name: "notEquals",
        type: "BigInt",
        description: "Checks if value does not equal a given value",
      });
      t.nullable.field({
        name: "greaterThan",
        type: "BigInt",
        description: "Checks if value is greater than a given value",
      });
      t.nullable.field({
        name: "greaterThanOrEqual",
        type: "BigInt",
        description: "Checks if value is greater than or equal a given value",
      });
      t.nullable.field({
        name: "lowerThan",
        type: "BigInt",
        description: "Checks if value is lower than a given value",
      });
      t.nullable.field({
        name: "lowerThanOrEqual",
        type: "BigInt",
        description: "Checks if value is lower than or equal a given value",
      });
      t.nullable.list.field({
        name: "in",
        type: "BigInt",
        description: "Checks if value is contained in a given array",
      });
      t.nullable.list.field({
        name: "notIn",
        type: "BigInt",
        description: "Checks if value is not contained in a given array",
      });
    },
  }),

  nexusFilterArrayType: inputObjectType({
    name: "BigIntArrayFilterInput",
    description: "Possible advanced filters for a BigInt[] value",
    definition(t) {
      t.nullable.field({
        name: "has",
        type: "BigInt",
        description: "Checks if the array has a given value",
      });
      t.nullable.list.field({
        name: "hasEvery",
        type: "BigInt",
        description: "Checks if the array has all given values",
      });
      t.nullable.list.field({
        name: "hasSome",
        type: "BigInt",
        description: "Checks if the array has any of the given values",
      });
      t.nullable.list.field({
        name: "equals",
        type: "BigInt",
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

  prismaType: "BigInt",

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

  openApiFormat: "int64",

  sortable: true,

  fallback: BigInt(0),

  example: BigInt(100),

  validate(value) {
    return typeof value === "bigint" || typeof value === "number";
  },

  parse(value) {
    if (!BIG_INT_REGEXP.test(value)) {
      return undefined;
    }

    return BigInt(value) || undefined;
  },
});
