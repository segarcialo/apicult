import { sign, verify } from "jsonwebtoken";
import { Persimon } from "../../classes/Persimon";

export function encode(input: any, expiresIn: string = "15m") {
  return sign({ payload: input }, Persimon.jwtSecret, { expiresIn });
}

export function decode(jwt: string) {
  if (!jwt) {
    return null;
  }

  try {
    return verify(jwt, Persimon.jwtSecret);
  } catch (e) {
    console.error(e);
    return null;
  }
}
