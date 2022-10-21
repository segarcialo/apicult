import fastSafeStringify from "fast-safe-stringify";
import { GraphQLError } from "graphql";
import { flatten, has, isArray } from "lodash";

import { ApicultError } from "@/main";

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

        // safePayload = [payload.toString(), safeStackTrace].join("\n");
        // Stacktrace does not
        safePayload = [payload.toString(), safeStackTrace].join("\n");
      } else {
        safePayload = payload.toString();
      }

      safePayload = payload.toString();
    }

    if (!safePayload || safePayload === "[object Object]") {
      safePayload = JSON.stringify(payload);
    }

    return safePayload;
  } catch {
    return fastSafeStringify(payload);
  }
}
