import { Kind } from "graphql/language";
import { isObject } from "lodash";
import { scalarType } from "nexus";

import { Scalar } from "@/classes/Scalar";
import { stringify } from "@/lib/utils/object";

export default new Scalar({
  apicultType: "json",

  nexusType: scalarType({
    name: "JSON",

    asNexusMethod: "json",

    description: "JSON custom scalar type",

    parseValue(value: any) {
      return JSON.parse(value);
    },

    serialize(value) {
      return stringify(value);
    },

    parseLiteral(ast: any) {
      if (ast.kind === Kind.STRING) {
        return JSON.parse(ast.value);
      }

      return null;
    },
  }),

  prismaType: "Json",

  openApiType: "string",

  sortable: false,

  fallback: {},

  example: {
    hi: "there",
  },

  validate(value) {
    return isObject(value);
  },

  parse(value) {
    if (isObject(value)) {
      return value;
    }

    try {
      return JSON.parse(value);
    } catch {
      return undefined;
    }
  },

  serialize(value) {
    try {
      return stringify(value);
    } catch {
      return undefined;
    }
  },
});
