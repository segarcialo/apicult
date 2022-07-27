import { Kind } from "graphql/language";
import { scalarType } from "nexus";

import { Scalar } from "../classes/Scalar";

export default new Scalar({
  persimonType: "json",

  nexusType: scalarType({
    name: "JSON",

    asNexusMethod: "json",

    description: "JSON custom scalar type",

    parseValue(value: any) {
      return JSON.parse(value);
    },

    serialize(value) {
      return JSON.stringify(value);
    },

    parseLiteral(ast: any) {
      if (ast.kind === Kind.STRING) {
        return JSON.parse(ast.value);
      }

      return null;
    },
  }),

  prismaType: "Json",

  sortable: false,

  fallback: {},
});
