import { Scalar } from "../classes/Scalar";

export default new Scalar({
  persimonType: "integer",

  nexusType: "Int",

  prismaType: "Int",

  prismaFilters: {
    equals: "equals",
    notEquals: "equals",
    biggerThan: "bt",
    biggerThanOrEqual: "bte",
    lowerThan: "lt",
    lowerThanOrEqual: "lte",
  },
});
