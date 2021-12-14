import { inputObjectType } from "nexus";
import { PersimonScalar } from "../classes/Scalar";

export default new PersimonScalar({
  persimonType: "boolean",

  nexusType: "Boolean",

  nexusFilterType: inputObjectType({
    name: "BooleanFilterInput",
    description: "Possible advanced filters for a Boolean value",
    definition(t) {
      t.nullable.boolean("equals", {
        description: "Checks if value equals a given boolean",
      });
    },
  }),

  prismaType: "Boolean",

  prismaFilters: {
    equals: "equals",
  },

  sortable: true,

  fallback: false,
});
