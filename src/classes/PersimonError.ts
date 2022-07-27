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

export const badRequestGraphQLResponse = (message?: string) =>
  new PersimonError({
    status: HttpStatuses.BAD_REQUEST,
    message: message ?? HttpMessages.BAD_REQUEST,
  }).graphQLError;

export const unauthorizedGraphQLResponse = (message?: string) =>
  new PersimonError({
    status: HttpStatuses.UNAUTHORIZED,
    message: message ?? HttpMessages.UNAUTHORIZED,
  }).graphQLError;

export const forbiddenGraphQLResponse = (message?: string) =>
  new PersimonError({
    status: HttpStatuses.FORBIDDEN,
    message: message ?? HttpMessages.FORBIDDEN,
  }).graphQLError;

export const notFoundGraphQLResponse = (message?: string) =>
  new PersimonError({
    status: HttpStatuses.NOT_FOUND,
    message: message ?? HttpMessages.NOT_FOUND,
  }).graphQLError;

export const methodNotAllowedGraphQLResponse = (message?: string) =>
  new PersimonError({
    status: HttpStatuses.METHOD_NOT_ALLOWED,
    message: message ?? HttpMessages.METHOD_NOT_ALLOWED,
  }).graphQLError;

export const serverErrorGraphQLResponse = (message?: string) =>
  new PersimonError({
    status: HttpStatuses.SERVER_ERROR,
    message: message ?? HttpMessages.SERVER_ERROR,
  }).graphQLError;

export const notImplementedGraphQLResponse = (message?: string) =>
  new PersimonError({
    status: HttpStatuses.NOT_IMPLEMENTED,
    message: message ?? HttpMessages.NOT_IMPLEMENTED,
  }).graphQLError;

export const badGatewayGraphQLResponse = (message?: string) =>
  new PersimonError({
    status: HttpStatuses.BAD_GATEWAY,
    message: message ?? HttpMessages.BAD_GATEWAY,
  }).graphQLError;
