import type { Persimon, PersimonContext } from "./Persimon";
import { each } from "lodash";

import getFilesOfType from "../lib/utils/getFilesOfType";
import { enhanceContext, getArgsFromReq } from "../lib/utils/reqUtils";
import { Policy } from "./Policy";

import type { PolicyList, PolicyNamesList } from "./Policy";
export type RestControllerArgs = Record<string, any>;

export interface RestControllerParams {
  name: string;
  description?: string;
  method: "get" | "post";
  url: string;
  policies: PolicyNamesList;
  resolve(args: RestControllerArgs, context: PersimonContext): any;
}

export class RestController {
  params: RestControllerParams;
  name: string;
  description: string;
  method: "get" | "post";
  policies: PolicyList;
  url: string;
  args: RestControllerArgs;

  constructor(params: RestControllerParams) {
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

  async resolve(
    args: RestControllerArgs,
    context: PersimonContext
  ): Promise<any> {
    // Overridden
    return {};
  }

  registerMiddleware(persimon: Persimon) {
    persimon.app[this.method](this.url, async (req: any, res: any) => {
      const context = enhanceContext(persimon.context, req, res);

      const args: RestControllerArgs = getArgsFromReq(req);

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

  static getRESTControllers(persimon: Persimon) {
    const restControllers = <RestController[]>(
      getFilesOfType([persimon.src], ["rest"])
    );

    each(restControllers, (controller) => {
      controller.hydrate(persimon);
    });

    return restControllers;
  }
}
