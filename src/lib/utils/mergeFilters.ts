import { isEmpty, merge } from "lodash";

/**
 * Merges original query/mutation filters with the provided ones with an AND operator
 *
 * @param originalFilters
 * @param newFilters
 */
export function mergeFilters(
  originalFilters: Record<string, any> = {},
  newFilters: Record<string, any> = {}
) {
  if (isEmpty(originalFilters)) {
    return newFilters || {};
  }

  if (isEmpty(newFilters)) {
    return originalFilters || {};
  }

  return {
    AND: [originalFilters, newFilters],
  };
}
