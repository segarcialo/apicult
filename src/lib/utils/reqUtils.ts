import { last } from "lodash";

import { decodeJWT } from "../crypto/jwt";

import type {
  PersimonAuthenticatedUser,
  PersimonContext,
} from "../../classes/Persimon";
import type { Persimon } from "../../main";

export function enhanceReq(req: any) {
  // Look for __jwt in parameters or body
  // Also check for Authorization Header
  const { __jwt: jwtArg } = getArgsFromReq(req);
  // If it does not exist, look for the authorization header
  const authorizationHeader = req.headers.authorization;
  const jwtHeader = last((authorizationHeader || "").split(" "));

  const jwt = jwtHeader || jwtArg;

  const decodedJwt = decodeJWT(jwt);

  if (!decodedJwt) {
    return req;
  }

  // Check if token is expired
  const iat = new Date(decodedJwt.iat * 1000);
  const exp = new Date(decodedJwt.exp * 1000);
  const now = new Date();

  if (now < iat || now > exp) {
    return req;
  }

  req.jwt = {
    raw: jwt,
    payload: decodedJwt.payload,
    iat,
    exp,
  };

  req.user = (req?.jwt as PersimonAuthenticatedUser)?.payload;

  return req;
}

export function enhanceContext(
  context: PersimonContext,
  req: any,
  res: any
): PersimonContext {
  const enhancedReq = enhanceReq(req);

  return {
    ...context,
    req: enhancedReq,
    res,
    user: enhancedReq?.user,
    jwt: enhancedReq?.jwt,
  };
}

export function getArgsFromReq(req: any): Record<string, any> {
  return {
    ...(req.body || {}),
    ...(req.params || {}),
    ...(req.query || {}),
  };
}
