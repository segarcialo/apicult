export enum HttpStatuses {
  OK = 200,
  BAD_REQUEST = 400,
  UNAUTHORIZED = 401,
  FORBIDDEN = 403,
  NOT_FOUND = 404,
  METHOD_NOT_ALLOWED = 405,
  SERVER_ERROR = 500,
  NOT_IMPLEMENTED = 501,
  BAD_GATEWAY = 502,
}

export enum HttpMessages {
  OK = "OK",
  BAD_REQUEST = "Bad Request",
  UNAUTHORIZED = "Unauthorized",
  FORBIDDEN = "Forbidden",
  NOT_FOUND = "Not Found",
  METHOD_NOT_ALLOWED = "Method Not Allowed",
  SERVER_ERROR = "Server Error",
  NOT_IMPLEMENTED = "Not Implemented",
  BAD_GATEWAY = "Bad Gateway",
}

export interface RestResponseParams {
  status?: number;
  message?: string;
  download?: string;
  downloadFilename?: string;
}

export class RestResponse {
  status: number;
  message: string;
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
}

export const badRequestHttpResponse = (message?: string) =>
  new RestResponse({
    status: HttpStatuses.BAD_REQUEST,
    message: message ?? HttpMessages.BAD_REQUEST,
  });

export const unauthorizedHttpResponse = (message?: string) =>
  new RestResponse({
    status: HttpStatuses.UNAUTHORIZED,
    message: message ?? HttpMessages.UNAUTHORIZED,
  });

export const forbiddenHttpResponse = (message?: string) =>
  new RestResponse({
    status: HttpStatuses.FORBIDDEN,
    message: message ?? HttpMessages.FORBIDDEN,
  });

export const notFoundHttpResponse = (message?: string) =>
  new RestResponse({
    status: HttpStatuses.NOT_FOUND,
    message: message ?? HttpMessages.NOT_FOUND,
  });

export const methodNotAllowedHttpResponse = (message?: string) =>
  new RestResponse({
    status: HttpStatuses.METHOD_NOT_ALLOWED,
    message: message ?? HttpMessages.METHOD_NOT_ALLOWED,
  });

export const serverErrorHttpResponse = (message?: string) =>
  new RestResponse({
    status: HttpStatuses.SERVER_ERROR,
    message: message ?? HttpMessages.SERVER_ERROR,
  });

export const notImplementedHttpResponse = (message?: string) =>
  new RestResponse({
    status: HttpStatuses.NOT_IMPLEMENTED,
    message: message ?? HttpMessages.NOT_IMPLEMENTED,
  });

export const badGatewayHttpResponse = (message?: string) =>
  new RestResponse({
    status: HttpStatuses.BAD_GATEWAY,
    message: message ?? HttpMessages.BAD_GATEWAY,
  });

export const fileDownloadHttpResponse = (file: string, filename?: string) =>
  new RestResponse({
    download: file,
    downloadFilename: filename,
  });
