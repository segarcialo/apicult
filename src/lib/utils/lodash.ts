/**
 * Lodash-like methods to use without importing `lodash`
 */
import { camelCase as lodashCamelCase } from "lodash";

/**
 * Runs an iteratee function N times.
 * See https://lodash.com/docs/4.17.15#times
 */
export function times<T = any>(num: number, iteratee: (i?: number) => T): T[] {
  return new Array(num).map((undef, index) => {
    return iteratee(index);
  });
}

/**
 * Returns a random number
 */
export function random(min: number, max: number) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

/**
 * Returns a random item from a collection
 */
export function sample<T = any>(collection: T[]) {
  if (collection.length === 0) {
    return undefined;
  }

  const index = random(0, collection.length - 1);
  return collection[index];
}

/**
 * Returns a string transformed to camelCase
 * TODO
 */
export function camelCase(text: string) {
  return lodashCamelCase(text);
}

/**
 * Returns a string transformed to PascalCase
 * TODO
 */
export function pascalCase(text: string) {
  const camel = camelCase(text);
  return camel.slice(0, 1).toUpperCase() + camel.slice(1);
}

/**
 * Returns the provided collection without falsy items
 */
export function compact<T = unknown>(collection: T[]) {
  return collection.filter((item) => Boolean(item));
}

/**
 * Recuersively flattens an array
 */
export function flatten<T = unknown>(collection: T[]) {
  return collection.flat(Infinity);
}
