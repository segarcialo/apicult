import { InvalidArgumentError } from "commander";

export function intParser(value: string, errorMsg?: string) {
  try {
    const parsedValue = parseInt(value, 10);

    if (isNaN(parsedValue)) {
      throw new InvalidArgumentError(errorMsg || "Not a valid number");
    }

    return value;
  } catch (err) {
    throw new InvalidArgumentError(errorMsg || "Not a valid number");
  }
}

// export function stringArrayParser(value: string, errorMsg?: string) {
//   try {
//     const parsedValue = value.split(",").map((item) => item.trim());

//     return parsedValue;
//   } catch {
//     throw new InvalidArgumentError(errorMsg || "Not a string[]");
//   }
// }
