import { InvalidArgumentError } from "commander";

export function intParser(value: string, errorMsg?: string) {
  const parsedValue = parseInt(value, 10);

  if (isNaN(parsedValue)) {
    throw new InvalidArgumentError(errorMsg || "Not a valid number");
  }

  return value;
}
