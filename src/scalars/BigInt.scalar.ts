import { inputObjectType, scalarType } from "nexus";
import { BigIntResolver } from "graphql-scalars";
import { PersimonScalar } from "../classes/Scalar";

export default new PersimonScalar({
  persimonType: "bigint",

  // https://github.com/Urigo/graphql-scalars/blob/master/src/scalars/BigInt.ts
  nexusType: BigIntResolver,

  nexusFilterType: inputObjectType({
    name: "BigIntFilterInput",
    description: "Possible advanced filters for a BigInt value",
    definition(t) {
      t.nullable.field({
        name: "equals",
        type: "BigInt",
        description: "Checks if value equals a given number",
      });
      t.nullable.field({
        name: "notEquals",
        type: "BigInt",
        description: "Checks if value does not equal a given number",
      });
      t.nullable.field({
        name: "greaterThan",
        type: "BigInt",
        description: "Checks if value is greater than a given number",
      });
      t.nullable.field({
        name: "greaterThanOrEqual",
        type: "BigInt",
        description: "Checks if value is greater than or equal a given number",
      });
      t.nullable.field({
        name: "lowerThan",
        type: "BigInt",
        description: "Checks if value is lower than a given number",
      });
      t.nullable.field({
        name: "lowerThanOrEqual",
        type: "BigInt",
        description: "Checks if value is lower than or equal a given number",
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
  },

  sortable: true,

  fallback: 0,
});
