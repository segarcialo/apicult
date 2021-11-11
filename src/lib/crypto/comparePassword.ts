import { compareSync } from "bcryptjs";

export function comparePassword(plain: string, hash?: string) {
  if (!hash) {
    return false;
  }

  return compareSync(plain, hash);
}
