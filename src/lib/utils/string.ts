import { sample, times } from "@/lib/utils/lodash";

const NUMBERS = "0123456789";
const LOWERCASE = "abdcdefghijklmnopqrstuvwxyz";
const UPPERCASE = LOWERCASE.toUpperCase();
const ALPHABET = [NUMBERS, LOWERCASE, UPPERCASE].join("");

export function randomString(length: number) {
  return times(length, () => sample(ALPHABET.split(""))).join("");
}

export function randomNumericString(length: number) {
  return times(length, () => sample(NUMBERS.split(""))).join("");
}
