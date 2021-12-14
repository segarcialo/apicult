import { inputObjectType } from "nexus";
import { PersimonScalar } from "../classes/Scalar";

export default new PersimonScalar({
  persimonType: "float",

  nexusType: "Float",

  nexusFilterType: inputObjectType({
    name: "FloatFilterInput",
    description: "Possible advanced filters for a Float value",
    definition(t) {
      t.nullable.float("equals", {
        description: "Checks if value equals a given number",
      });
      t.nullable.float("notEquals", {
        description: "Checks if value does not equal a given number",
      });
      t.nullable.float("greaterThan", {
        description: "Checks if value is greater than a given number",
      });
      t.nullable.float("greaterThanOrEqual", {
        description: "Checks if value is greater than or equal a given number",
      });
      t.nullable.float("lowerThan", {
        description: "Checks if value is lower than a given number",
      });
      t.nullable.float("lowerThanOrEqual", {
        description: "Checks if value is lower than or equal a given number",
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
  },

  sortable: true,

  fallback: 0,
});
