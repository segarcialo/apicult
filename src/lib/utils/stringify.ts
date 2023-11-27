import fastSafeStringify from "fast-safe-stringify";
import { GraphQLError } from "graphql";

import { flatten, has } from "@/lib/utils/lodash";
import { ApicultError } from "@/main";

/**
 * Some objects might be stringified as [object Object],
 * while others (generally class instances) might be just a string.
 * There is a special edge-case with GraphQL Errors
 */
export function stringify(payload: any) {
  let safePayload = payload?.toString();

  if (payload instanceof ApicultError) {
    payload = payload.graphQLError;
  }

  try {
    if (
      payload instanceof GraphQLError ||
      payload instanceof Error ||
      has(payload, "extensions")
    ) {
      const stacktrace: string | string[] =
        payload?.stack ||
        (payload.extensions?.stacktrace as string[]) ||
        (payload.extensions?.exception?.stacktrace as string[]);

      // Stacktrace for GraphQL is not relevant as it is from Apicult inner files
      if (stacktrace && !(payload instanceof GraphQLError)) {
        const safeStackTrace = flatten([stacktrace]).join("\n");

        safePayload = safeStackTrace.includes(payload.toString())
          ? safeStackTrace
          : [payload.toString(), safeStackTrace].join("\n");
      } else {
        safePayload = payload.toString();
      }
    }

    if (!safePayload || safePayload === "[object Object]") {
      // safePayload = JSON.stringify(payload);
      safePayload = JSON.stringify(payload, null, `\t`);
    }

    return safePayload;
  } catch {
    return fastSafeStringify(payload, null, `\t`);
  }
}
