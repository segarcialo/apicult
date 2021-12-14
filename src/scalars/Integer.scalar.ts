import { inputObjectType } from "nexus";
import { PersimonScalar } from "../classes/Scalar";

export default new PersimonScalar({
  persimonType: "integer",

  nexusType: "Int",

  nexusFilterType: inputObjectType({
    name: "IntegerFilterInput",
    description: "Possible advanced filters for an Int value",
    definition(t) {
      t.nullable.int("equals", {
        description: "Checks if value equals a given number",
      });
      t.nullable.int("notEquals", {
        description: "Checks if value does not equal a given number",
      });
      t.nullable.int("greaterThan", {
        description: "Checks if value is greater than a given number",
      });
      t.nullable.int("greaterThanOrEqual", {
        description: "Checks if value is greater than or equal a given number",
      });
      t.nullable.int("lowerThan", {
        description: "Checks if value is lower than a given number",
      });
      t.nullable.int("lowerThanOrEqual", {
        description: "Checks if value is lower than or equal a given number",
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
  },

  sortable: true,

  fallback: 0,
});
