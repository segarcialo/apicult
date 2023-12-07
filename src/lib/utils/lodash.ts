/**
 * Lodash-like methods to use without importing `lodash`
 */
import lodashMerge from "lodash.merge";
import lodashSnakeCase from "lodash.snakecase";

/**
 * Runs an iteratee function N times.
 * See https://lodash.com/docs/4.17.15#times
 */
export function times<T = any>(num: number, iteratee: (i?: number) => T): T[] {
  return new Array(num).fill(undefined).map((undef, index) => {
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
 * ransforms a string into PamelCase
 */
export function pascalCase(text: string) {
  const camel = camelCase(text);
  return camel.slice(0, 1).toUpperCase() + camel.slice(1);
}

/**
 * Transforms a string into snake_case
 */
export function snakeCase(text: string) {
  return lodashSnakeCase(text);
}

/**
 * Transforms a string into camelCase
 */
export function camelCase(text: string) {
  const [firstWord, ...restWords] = snakeCase(text).split("_");
  return firstWord + restWords.map((word) => pascalCase(word)).join("");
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
export function flatten<T = unknown>(collection: any[]) {
  return collection.flat(Infinity) as T[];
}

/**
 * Checks if a collection is empty
 */
export function isEmpty<T = unknown>(target: T) {
  if (Array.isArray(target)) {
    return target.length === 0;
  }

  if (typeof target === "object") {
    return Object.keys(target).length === 0;
  }

  return !target;
}

/**
 * Compares two objects
 */
export function isEqual<T = unknown>(obj1: T, obj2: T) {
  if (typeof obj1 === "object") {
    return JSON.stringify(obj1) === JSON.stringify(obj2);
  }

  return obj1 === obj2;
}

/**
 * Deep merges two objects
 */
export function merge<T = unknown>(obj1: T, obj2: T) {
  return lodashMerge(obj1, obj2);
}

/**
 * Gets a value of an object given a key
 */
export function get<T = unknown, K = unknown>(
  target: K,
  key: string,
  defaultValue = undefined
) {
  return (target[key] as T) ?? (defaultValue as T);
}

/**
 * Reduces an object in a lodash-stype:
 * passing (memo, val, key)
 */
export function reduce<Value, Memo>(
  target: Record<string, Value>,
  iteratee: (memo: Memo, val: Value, key: string) => Memo,
  memo: Memo
) {
  return Object.entries(target || {}).reduce((acc, entries) => {
    return iteratee(acc, entries[1], entries[0]);
  }, memo);
}

/**
 * Omits an item from an array
 */
export function without<T>(collection: T[], target: T) {
  return collection.filter((item) => item !== target);
}

/**
 * Omits a key from an object
 */
export function omit<T>(object: T, key: string) {
  const newObject = { ...object };
  delete newObject[key];
  return newObject;
}

/**
 * Returns a capitalized string
 */
export function capitalize(text: string, allWords = false) {
  const splittedText = allWords ? text.split(" ") : [text];

  return splittedText
    .map((item) => {
      return item[0].toUpperCase() + item.slice(1).toLowerCase();
    })
    .join(" ");
}

/**
 * Returns a set of values that are not repeated
 */
export function uniq<T>(collection: T[]) {
  return collection.filter((item, i) => {
    return collection.indexOf(item) === i;
  });
}

/**
 * Checks if an object has a recursive set of keys
 */
export function has(obj: Record<string, any>, keyPath: string) {
  const keys = keyPath.split(".");

  if (keys.length === 0) {
    return false;
  }

  const firstKey = keys[0];
  const hasFirstKey = Object.keys(obj).includes(firstKey);

  if (keys.length === 1) {
    return hasFirstKey;
  }

  return has(obj[firstKey], keys.slice(1).join("."));
}

/**
 * Returns a rendered string from a template and variables
 */
export function template(content: string) {
  // return (params: Record<string, string>) => {
  //   return;
  // };
  return (params: Record<string, string>) => {
    return reduce(
      params,
      (memo, val, key) => {
        return memo.replace(new RegExp(`<%- ${key} %>`, "gi"), val);
      },
      content
    );
  };
  // return lodashTemplate(content);
}

/**
 * Returns a collection grouped by a given key or iteration result
 */
export function groupBy<T = any>(
  collection: T[],
  keyFn: string | ((item: T) => any)
) {
  return collection.reduce((memo, item) => {
    const key = typeof keyFn === "string" ? item[keyFn] : keyFn(item);
    memo[key] ||= [];
    memo[key].push(item);
    return memo;
  }, {} as Record<string, T[]>);
}

/**
 * Returns the first element of a collection
 */
export function first<T = any>(collection?: T[]) {
  if (collection?.length === 0) {
    return undefined;
  }

  return collection[0];
}

/**
 * Returns the last element of a collection
 */
export function last<T = any>(collection?: T[]) {
  if (collection?.length === 0) {
    return undefined;
  }

  return collection.slice(-1)[0];
}

/**
 * Returns a collection sorted by a given key or iteration result
 */
export function sortBy<T = any>(
  collection: T[],
  keyFn: string | ((item: T) => any)
) {
  return collection.sort((prev, next) => {
    const prevKey = typeof keyFn === "string" ? prev[keyFn] : keyFn(prev);
    const nextKey = typeof keyFn === "string" ? next[keyFn] : keyFn(next);

    if (prevKey > nextKey) {
      return 1;
    }

    if (prevKey < nextKey) {
      return -1;
    }

    return 0;
  });
}
