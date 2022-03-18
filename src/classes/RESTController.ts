import type {
  Persimon,
  PersimonContext,
  PersimonAuthenticatedUser,
} from "./Persimon";
import { each } from "lodash";

import getFilesOfType from "../lib/utils/getFilesOfType";
import { PersimonPolicy } from "./Policy";

import type { PersimonPolicyList, PersimonPolicyNamesList } from "./Policy";
export type PersimonRESTControllerArgs = Record<string, any>;

export interface PersimonRESTControllerParams {
  name: string;
  description?: string;
  method: "get" | "post";
  url: string;
  policies: PersimonPolicyNamesList;
  resolve(args: PersimonRESTControllerArgs, context: PersimonContext): any;
}

export class PersimonRESTController {
  params: PersimonRESTControllerParams;
  name: string;
  description: string;
  method: "get" | "post";
  policies: PersimonPolicyList;
  url: string;
  args: PersimonRESTControllerArgs;

  constructor(params: PersimonRESTControllerParams) {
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
    this.policies = PersimonPolicy.hydratePolicies(
      persimon,
      this.params.policies
    );
  }

  async resolve(
    args: PersimonRESTControllerArgs,
    context: PersimonContext
  ): Promise<any> {
    // Overridden
    return {};
  }

  registerMiddleware(persimon: Persimon) {
    persimon.app[this.method](this.url, async (req: any, res: any) => {
      const context: PersimonContext = {
        ...persimon.context,
        req,
        res,
        user: (req?.user as PersimonAuthenticatedUser)?.payload,
      };

      const args: PersimonRESTControllerArgs = {
        ...(req.body || {}),
        ...(req.params || {}),
      };

      const isAllowed = await PersimonPolicy.isAllowed(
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
    const restControllers = <PersimonRESTController[]>(
      getFilesOfType([persimon.src], ["rest"])
    );

    each(restControllers, (controller) => {
      controller.hydrate(persimon);
    });

    return restControllers;
  }
}
