import getFilesOfType from "../lib/utils/getFilesOfType";
import { compact, map } from "lodash";
import { basename } from "path";

import { PersimonError } from "./Error";

import type { Persimon, PersimonContext } from "./Persimon";
import type { PersimonErrorParams } from "./Error";

class PersimonPolicyResponse {
  isAllowed: boolean;

  constructor(isAllowed: boolean) {
    this.isAllowed = isAllowed;
  }
}

export type PersimonPolicyCallback = (
  error: any,
  isAllowed: boolean
) => PersimonPolicyResponse;

export interface PersimonPolicyParams {
  name: string;
  description?: string;
  error: PersimonErrorParams;
  fn(
    context: PersimonContext,
    callback: PersimonPolicyCallback
  ): Promise<PersimonPolicyResponse>;
}

export class PersimonPolicy {
  name: string;
  description: string;
  error: PersimonError;

  constructor(params: PersimonPolicyParams) {
    this.name = params.name;
    this.description = params.description || params.name;

    this.fn = async (context: PersimonContext) =>
      params.fn(context, PersimonPolicy.callback).catch(async (e) => {
        return PersimonPolicy.callback(e, false);
      });

    this.error = new PersimonError(params.error);
  }

  async fn(context: PersimonContext) {
    // Overridden
    return new PersimonPolicyResponse(false);
  }

  static callback(error: any, isAllowed: boolean) {
    if (error) {
      console.error(error);
    }

    return new PersimonPolicyResponse(!error && isAllowed);
  }

  static getPolicies(persimon: Persimon) {
    const files = getFilesOfType([persimon.src], "policy");

    return compact(
      map(files, (path) => {
        const filename = basename(path);

        try {
          const controller: PersimonPolicy = require(path).default;
          return controller;
        } catch (e) {
          // TODO Error
          console.error(`ERROR EN ${filename}`);
          console.error(e);
          return;
        }
      })
    );
  }

  static async isAllowed(
    context: PersimonContext,
    policies: PersimonPolicy[] | boolean
  ): Promise<boolean | PersimonError> {
    if (typeof policies === "boolean") {
      return policies;
    }

    for (let i = 0; i < policies.length; i++) {
      const policy = policies[i];
      const { isAllowed } = await policy.fn(context);

      if (!isAllowed) {
        return policy.error;
      }
    }

    return true;
  }
}
