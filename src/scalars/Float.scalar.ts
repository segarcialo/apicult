import { inputObjectType } from "nexus";
import { PersimonScalar } from "../classes/Scalar";

export default new PersimonScalar({
  persimonType: "float",

  nexusType: "Float",

  nexusInputType: inputObjectType({
    name: "FloatFilterInput",
    description: "Possible advanced filters for a Float value",
    definition(t) {
      t.nullable.int("equals", {
        description: "Checks if value equals a given number",
      });
      t.nullable.int("notEquals", {
        description: "Checks if value does not equal a given number",
      });
      t.nullable.int("biggerThan", {
        description: "Checks if value is bigger than a given number",
      });
      t.nullable.int("biggerThanOrEqual", {
        description: "Checks if value is bigger than or equal a given number",
      });
      t.nullable.int("lowerThan", {
        description: "Checks if value is lower than a given number",
      });
      t.nullable.int("lowerThanOrEqual", {
        description: "Checks if value is lower than or equal a given number",
      });
    },
  }),

  prismaType: "Float",

  prismaFilters: {
    equals: "equals",
    notEquals: "equals",
    biggerThan: "bt",
    biggerThanOrEqual: "bte",
    lowerThan: "lt",
    lowerThanOrEqual: "lte",
  },
});
