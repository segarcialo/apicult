import { GraphQLError } from "graphql";

export interface ApicultErrorParams {
  message?: string;
  status?: number | string;
}

export class ApicultError extends Error {
  graphQLError: GraphQLError;
  message: string;
  status: number;

  constructor(params: ApicultErrorParams | GraphQLError | Error) {
    super();

    if (params instanceof GraphQLError) {
      this.graphQLError = params;
      return;
    }

    this.message = params.message || "Error";

    if (params instanceof Error) {
      this.status = 500;

      this.graphQLError = new GraphQLError(
        params.message,
        params.stack
          ? {
              extensions: {
                status: this.status.toString(),
                exception: { stacktrace: [params.stack] },
              },
            }
          : undefined
      );
      return;
    }

    this.status = parseInt(params.status.toString()) || 500;

    this.graphQLError = new GraphQLError(
      params.message || "Error",
      params.status
        ? {
            extensions: {
              status: params.status.toString(),
            },
          }
        : undefined
    );
  }
}
