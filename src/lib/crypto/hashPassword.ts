import { hashSync, genSaltSync } from "bcryptjs";

export function hashPassword(plain: string) {
  return hashSync(plain, genSaltSync());
}
