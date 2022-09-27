import { GraphQLError } from "graphql";

export interface PersimonErrorParams {
  message?: string;
  status?: number | string;
}

export class PersimonError {
  graphQLError: GraphQLError;

  constructor(params: PersimonErrorParams | GraphQLError | Error) {
    if (params instanceof GraphQLError) {
      this.graphQLError = params;
      return;
    }

    if (params instanceof Error) {
      this.graphQLError = new GraphQLError(
        params.message,
        undefined,
        undefined,
        undefined,
        undefined,
        params,
        { exception: { stacktrace: [params.stack] || undefined } }
      );
      return;
    }

    this.graphQLError = new GraphQLError(
      params.message || "Error",
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      params.status ? { exception: { code: `${params.status}` } } : undefined
    );
  }
}
