import { GraphQLError } from "graphql";

import { HttpMessages, HttpStatuses } from "./HttpResponses";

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

export const badRequestGraphQLResponse = new PersimonError({
  status: HttpStatuses.BAD_REQUEST,
  message: HttpMessages.BAD_REQUEST,
}).graphQLError;

export const unauthorizedGraphQLResponse = new PersimonError({
  status: HttpStatuses.UNAUTHORIZED,
  message: HttpMessages.UNAUTHORIZED,
}).graphQLError;

export const forbiddenGraphQLResponse = new PersimonError({
  status: HttpStatuses.FORBIDDEN,
  message: HttpMessages.FORBIDDEN,
}).graphQLError;

export const notFoundGraphQLResponse = new PersimonError({
  status: HttpStatuses.NOT_FOUND,
  message: HttpMessages.NOT_FOUND,
}).graphQLError;

export const methodNotAllowedGraphQLResponse = new PersimonError({
  status: HttpStatuses.METHOD_NOT_ALLOWED,
  message: HttpMessages.METHOD_NOT_ALLOWED,
}).graphQLError;

export const serverErrorGraphQLResponse = new PersimonError({
  status: HttpStatuses.SERVER_ERROR,
  message: HttpMessages.SERVER_ERROR,
}).graphQLError;

export const notImplementedGraphQLResponse = new PersimonError({
  status: HttpStatuses.NOT_IMPLEMENTED,
  message: HttpMessages.NOT_IMPLEMENTED,
}).graphQLError;

export const badGatewayGraphQLResponse = new PersimonError({
  status: HttpStatuses.BAD_GATEWAY,
  message: HttpMessages.BAD_GATEWAY,
}).graphQLError;
