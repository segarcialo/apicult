import { decodeJWT } from "@/lib/crypto/jwt";
import { last } from "@/lib/utils/lodash";

import type { ApicultAuthenticatedUser, Context } from "@/classes/Apicult";

export interface JwtRequest {
  __jwt: string;
}

export function enhanceReq(req: any) {
  // Look for __jwt in parameters or body
  // Also check for Authorization Header
  const { __jwt: jwtArg } = getArgsFromReq<JwtRequest>(req);

  // If it does not exist, look for the authorization header
  const authorizationHeader = req.headers.authorization as string;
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

  req.session = (req?.jwt as ApicultAuthenticatedUser)?.payload;

  return req;
}

export function enhanceContext(context: Context, req: any): Context {
  const enhancedReq = enhanceReq(req);

  return {
    ...context,
    req: enhancedReq,
    session: enhancedReq?.session,
    jwt: enhancedReq?.jwt,
  };
}

export function getArgsFromReq<T extends Record<string, any>>(req: any): T {
  return {
    ...(req.body || {}),
    ...(req.params || {}),
    ...(req.query || {}),
  };
}
