import { reduce, trim } from "lodash";

export function getChildrenPopulate(populate: string[], name: string) {
  return reduce(
    populate,
    (memo, item) => {
      const [parentPopulate, ...childrenPopulate] = (item || "").split(".");
      const sanitizedChildrenPopulate = childrenPopulate.join(".") || undefined;

      return trim(parentPopulate) === name && sanitizedChildrenPopulate
        ? [...memo, sanitizedChildrenPopulate]
        : memo;
    },
    []
  );
}
