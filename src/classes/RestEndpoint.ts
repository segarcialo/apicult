import type { Persimon, Context } from "./Persimon";
import { each } from "lodash";

import getFilesOfType from "../lib/utils/getFilesOfType";
import { enhanceContext, getArgsFromReq } from "../lib/utils/reqUtils";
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
    persimon.app[this.method](this.url, async (req: any, res: any) => {
      const context = enhanceContext(persimon.context, req, res);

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
        res.status(401);
        res.send("Unauthorized");
        return;
      }

      return this.resolve(args, context).catch((e) => {
        console.error(e);
        res.status(500);
        res.send("Server Error");
      });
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
