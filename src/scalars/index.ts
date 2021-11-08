import { reduce } from "lodash";

import BooleanScalar from "./Boolean.scalar";
import DateTimeScalar from "./DateTime.scalar";
import FloatScalar from "./Float.scalar";
import IntegerScalar from "./Integer.scalar";
import JSONScalar from "./JSON.scalar";
import StringScalar from "./String.scalar";

export default reduce(
  [
    BooleanScalar,
    DateTimeScalar,
    FloatScalar,
    IntegerScalar,
    JSONScalar,
    StringScalar,
  ],
  (memo, scalar) => ({
    ...memo,
    [scalar.persimonType]: scalar,
  }),
  {}
);
