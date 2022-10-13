import { Response } from "express";

import { PersimonError } from "./PersimonError";

export enum HttpStatuses {
  OK = 200,
  BAD_REQUEST = 400,
  UNAUTHORIZED = 401,
  FORBIDDEN = 403,
  NOT_FOUND = 404,
  SERVER_ERROR = 500,
}

export enum HttpMessages {
  OK = "OK",
  BAD_REQUEST = "Bad Request",
  UNAUTHORIZED = "Unauthorized",
  FORBIDDEN = "Forbidden",
  NOT_FOUND = "Not Found",
  SERVER_ERROR = "Server Error",
}

export interface RestResponseParams {
  status?: number;
  message?: any;
  download?: string;
  downloadFilename?: string;
}

export class RestResponse {
  status: number;
  message: any;
  download?: string;
  downloadFilename?: string;

  constructor(params: RestResponseParams) {
    this.status = params.status ?? HttpStatuses.OK;
    this.download = params.download;
    this.downloadFilename = params.download
      ? params.downloadFilename
      : undefined;

    if (params.message) {
      this.message = params.message;
    } else if (this.status in HttpStatuses) {
      const errorName = HttpStatuses[this.status];
      if (errorName in HttpMessages) {
        this.message = HttpMessages[errorName as keyof typeof HttpMessages];
      }
    } else {
      this.message = `${this.status}`;
    }
  }

  send(res: Response) {
    if (this.download) {
      res.status(this.status);
      return res.download(this.download, this.downloadFilename);
    }

    res.status(this.status);
    return res.send(this.message);
  }
}

export const successHttpResponse = (message?: any) =>
  new RestResponse({
    status: HttpStatuses.OK,
    message: message ?? HttpMessages.OK,
  });

export const badRequestHttpResponse = (message?: any) =>
  new RestResponse({
    status: HttpStatuses.BAD_REQUEST,
    message: message ?? HttpMessages.BAD_REQUEST,
  });

export const unauthorizedHttpResponse = (message?: any) =>
  new RestResponse({
    status: HttpStatuses.UNAUTHORIZED,
    message: message ?? HttpMessages.UNAUTHORIZED,
  });

export const forbiddenHttpResponse = (message?: any) =>
  new RestResponse({
    status: HttpStatuses.FORBIDDEN,
    message: message ?? HttpMessages.FORBIDDEN,
  });

export const notFoundHttpResponse = (message?: any) =>
  new RestResponse({
    status: HttpStatuses.NOT_FOUND,
    message: message ?? HttpMessages.NOT_FOUND,
  });

export const serverErrorHttpResponse = (message?: any) =>
  new RestResponse({
    status: HttpStatuses.SERVER_ERROR,
    message: message ?? HttpMessages.SERVER_ERROR,
  });

export const fileDownloadHttpResponse = (file: string, filename?: string) =>
  new RestResponse({
    download: file,
    downloadFilename: filename,
  });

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

export const serverErrorGraphQLResponse = (message?: string) =>
  new PersimonError({
    status: HttpStatuses.SERVER_ERROR,
    message: message ?? HttpMessages.SERVER_ERROR,
  }).graphQLError;

export const openApiErrorResponses = {
  [HttpStatuses.BAD_REQUEST]: {
    description: HttpMessages.BAD_REQUEST,
  },
  [HttpStatuses.UNAUTHORIZED]: {
    description: HttpMessages.UNAUTHORIZED,
  },
  [HttpStatuses.FORBIDDEN]: {
    description: HttpMessages.FORBIDDEN,
  },
  [HttpStatuses.NOT_FOUND]: {
    description: HttpMessages.NOT_FOUND,
  },
  [HttpStatuses.SERVER_ERROR]: {
    description: HttpMessages.SERVER_ERROR,
  },
};
