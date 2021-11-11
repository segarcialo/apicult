import { hashSync, genSaltSync, compareSync } from "bcryptjs";

export function hashPassword(plain: string) {
  return hashSync(plain, genSaltSync());
}

export function comparePassword(plain: string, hash?: string) {
  return hash ? compareSync(plain, hash) : false;
}
