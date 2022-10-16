import { sign, verify } from "jsonwebtoken";

import { Apicult } from "@/classes/Apicult";

export interface EncodeJwtOptions {
  minutes?: number;
  secret?: string;
}

export function encodeJWT(input: any, options: EncodeJwtOptions = {}) {
  return sign({ payload: input }, options?.secret || Apicult.jwtSecret, {
    expiresIn: `${options?.minutes || 60}m`,
  });
}

export interface DecodeJwtOptions {
  secret?: string;
}

export function decodeJWT(jwt: string, options: DecodeJwtOptions = {}) {
  if (!jwt) {
    return undefined;
  }

  try {
    const decodedJwt = verify(jwt, options?.secret || Apicult.jwtSecret);

    if (typeof decodedJwt === "string") {
      return undefined;
    }

    return decodedJwt;
  } catch (e) {
    return undefined;
  }
}
