import type { Persimon, Context } from "./Persimon";
import { each } from "lodash";

import getFilesOfType from "../lib/utils/getFilesOfType";
import { enhanceContext, getArgsFromReq } from "../lib/utils/reqUtils";
import { HttpMessages, HttpStatuses, RestResponse } from "./HttpResponses";
import { Policy } from "./Policy";

import type { PolicyList, PolicyNamesList } from "./Policy";
export type RestEndpointArgs = Record<string, any>;

export interface RestEndpointParams {
  name: string;
  description?: string;
  method: "get" | "post";
  url: string;
  policies: PolicyNamesList;
  resolve(args: RestEndpointArgs, context: Context): any;
}

export class RestEndpoint {
  params: RestEndpointParams;
  name: string;
  description: string;
  method: "get" | "post";
  policies: PolicyList;
  url: string;

  constructor(params: RestEndpointParams) {
    this.params = params;
    this.name = params.name;
    this.method = params.method;
    this.description =
      params.description ||
      `REST ${this.method.toUpperCase()} ${this.name} controller`;
    this.url = params.url;
    this.resolve = params.resolve;
  }

  hydrate(persimon: Persimon) {
    this.policies = Policy.hydratePolicies(persimon, this.params.policies);
  }

  async resolve(args: RestEndpointArgs, context: Context): Promise<any> {
    // Overridden
    return {};
  }

  registerMiddleware(persimon: Persimon) {
    persimon.server.app[this.method](this.url, async (req: any, res: any) => {
      const context = enhanceContext(persimon.context, req);

      const args: RestEndpointArgs = getArgsFromReq(req);

      const isAllowed = await Policy.isAllowed(
        this.policies,
        args,
        context
      ).catch((e) => {
        console.error(e);
        return false;
      });

      if (!isAllowed) {
        res.status(HttpStatuses.UNAUTHORIZED);
        res.send(HttpMessages.UNAUTHORIZED);
        return;
      }

      // Invoke resolver and return the returned value as 200 OK
      // If it throws an error, return a 500 Server Error
      // If it returns a RestError instance, return it as an error

      let done = false;
      const output = await this.resolve(args, context).catch((e) => {
        console.error(e);
        res.status(HttpStatuses.SERVER_ERROR);
        res.send(HttpMessages.SERVER_ERROR);
        done = true;
        return undefined;
      });

      if (done) {
        return;
      }

      if (output instanceof RestResponse) {
        if (output.download) {
          res.status(output.status);
          return res.download(output.download, output.downloadFilename);
        }

        res.status(output.status);
        return res.send(output.message);
      }

      res.status(HttpStatuses.OK);
      return res.send(output ?? HttpMessages.OK);
    });
  }

  static getRestEndpoints(persimon: Persimon) {
    const restEndpoints = <RestEndpoint[]>(
      getFilesOfType([persimon.src], ["rest"])
    );

    each(restEndpoints, (controller) => {
      controller.hydrate(persimon);
    });

    return restEndpoints;
  }
}
