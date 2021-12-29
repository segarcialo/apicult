import { sign, verify } from "jsonwebtoken";
import { Persimon } from "../../classes/Persimon";

export interface EncodeJwtOptions {
  minutes?: number;
  secret?: string;
}

export function encodeJWT(input: any, options: EncodeJwtOptions = {}) {
  return sign({ payload: input }, options?.secret || Persimon.jwtSecret, {
    expiresIn: `${options?.minutes || 60}m`,
  });
}

export interface DecodeJwtOptions {
  secret?: string;
}

export function decodeJWT(jwt: string, options: DecodeJwtOptions = {}) {
  if (!jwt) {
    return null;
  }

  try {
    return verify(jwt, options?.secret || Persimon.jwtSecret);
  } catch (e) {
    return null;
  }
}
