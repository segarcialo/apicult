import { HttpMessages, HttpStatuses } from "./HttpResponses";

export interface RestResponseParams {
  status: number;
  message?: string;
}

export class RestResponse {
  status: number;
  message: string;

  constructor(params: RestResponseParams) {
    this.status = params.status;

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

export const badRequestHttpResponse = new RestResponse({
  status: HttpStatuses.BAD_REQUEST,
  message: HttpMessages.BAD_REQUEST,
});

export const unauthorizedHttpResponse = new RestResponse({
  status: HttpStatuses.UNAUTHORIZED,
  message: HttpMessages.UNAUTHORIZED,
});

export const forbiddenHttpResponse = new RestResponse({
  status: HttpStatuses.FORBIDDEN,
  message: HttpMessages.FORBIDDEN,
});

export const notFoundHttpResponse = new RestResponse({
  status: HttpStatuses.NOT_FOUND,
  message: HttpMessages.NOT_FOUND,
});

export const methodNotAllowedHttpResponse = new RestResponse({
  status: HttpStatuses.METHOD_NOT_ALLOWED,
  message: HttpMessages.METHOD_NOT_ALLOWED,
});

export const serverErrorHttpResponse = new RestResponse({
  status: HttpStatuses.SERVER_ERROR,
  message: HttpMessages.SERVER_ERROR,
});

export const notImplementedHttpResponse = new RestResponse({
  status: HttpStatuses.NOT_IMPLEMENTED,
  message: HttpMessages.NOT_IMPLEMENTED,
});

export const badGatewayHttpResponse = new RestResponse({
  status: HttpStatuses.BAD_GATEWAY,
  message: HttpMessages.BAD_GATEWAY,
});
