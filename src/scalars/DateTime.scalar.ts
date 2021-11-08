import { scalarType } from "nexus";
import { Kind } from "graphql/language";
import { Scalar } from "../classes/Scalar";

export default new Scalar({
  persimonType: "datetime",

  nexusType: scalarType({
    name: "DateTime",

    description: "Date custom scalar type",

    parseValue(value) {
      return new Date(value);
    },

    serialize(value) {
      return value.toISOString();
    },

    parseLiteral(ast) {
      if (ast.kind === Kind.STRING) {
        return new Date(ast.value);
      }

      return null;
    },
  }),

  prismaType: "DateTime",

  prismaFilters: {
    equals: "equals",
    notEquals: "equals",
    before: "lt",
    after: "gt",
    beforeOrEqual: "gte",
    afterOrEqual: "bte",
  },
});
