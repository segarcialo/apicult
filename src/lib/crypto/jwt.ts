import { sign, verify } from "jsonwebtoken";
import { Persimon } from "../../classes/Persimon";

export function signJWT(input: any, expiresIn: string = "30s") {
  return sign({ payload: input }, Persimon.jwtSecret, { expiresIn });
}

export function verifyJWT(jwt: string) {
  try {
    return verify(jwt, Persimon.jwtSecret);
  } catch (e) {
    console.error(e);
    return null;
  }
}
