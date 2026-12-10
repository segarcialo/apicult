const NUMBERS = "0123456789";
const LOWERCASE = "abcdefghijklmnopqrstuvwxyz";
const UPPERCASE = LOWERCASE.toUpperCase();

const ALL_CHARACTERS = [...LOWERCASE, ...UPPERCASE, ...NUMBERS];

export function randomString(length = 50) {
  return Array.from(
    { length },
    () => ALL_CHARACTERS[Math.floor(Math.random() * ALL_CHARACTERS.length)]
  ).join("");
}
