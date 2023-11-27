import { GraphQLError } from "graphql";

import { RestResponse } from "@/classes/Responses";

export interface ApicultErrorParams {
  message?: string;
  status?: number | string;
}

export class ApicultError extends Error {
  graphQLError: GraphQLError;
  restError: RestResponse;
  message: string;
  status: number;

  constructor(
    params: ApicultErrorParams | GraphQLError | RestResponse | Error | string,
    status = 500
  ) {
    super();

    if (typeof params === "string") {
      this.message = params;
    } else {
      this.message = params.message || "Error";
    }

    if (params instanceof GraphQLError) {
      this.graphQLError = params;
      return;
    } else if (typeof params !== "string" && !(params instanceof Error)) {
      this.status = parseInt(`${params?.status}`, 10) || status;
    } else {
      this.status = status;
    }

    if (params instanceof RestResponse) {
      this.restError = params;
    }

    if (params instanceof Error) {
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

      this.restError = new RestResponse({
        message: params.message,
        status: this.status,
      });

      return;
    }

    this.status = parseInt(this.status.toString()) || 500;

    this.graphQLError = new GraphQLError(this.message, {
      extensions: {
        status: this.status.toString(),
      },
    });

    this.restError = new RestResponse({
      message: this.message,
      status: this.status,
    });
  }
}
