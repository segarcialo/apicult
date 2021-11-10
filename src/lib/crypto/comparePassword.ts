import { compareSync } from "bcryptjs";

export function comparePassword(plain: string, hash: string) {
  return compareSync(plain, hash);
}
