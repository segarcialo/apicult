import { Scalar } from "../classes/Scalar";

export default new Scalar({
  persimonType: "string",

  nexusType: "String",

  prismaType: "String",

  prismaFilters: {
    equals: "equals",
    notEquals: "equals",
    in: "in",
    notIn: "in",
    contains: "contains",
    notContains: "contains",
    startsWith: "startsWith",
    notStartsWith: "startsWith",
    endsWith: "endsWith",
    notEndsWith: "endsWith",
  },
});
