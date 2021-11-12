import getFilesOfType from "../lib/utils/getFilesOfType";
import { compact, map } from "lodash";
import { basename } from "path";

import { PersimonError } from "./Error";

import type { Persimon, PersimonContext } from "./Persimon";
import type { PersimonErrorParams } from "./Error";

class PersimonPolicyResponse {
  isAllowed: boolean;
  error: PersimonError;

  constructor(isAllowed: boolean | PersimonError) {
    if (isAllowed instanceof PersimonError) {
      this.isAllowed = false;
      this.error = isAllowed;
      return;
    }

    this.isAllowed = isAllowed;
  }
}

export interface PersimonPolicyResolver {
  allow(): PersimonPolicyResponse;
  deny(error?: PersimonError): PersimonPolicyResponse;
}

export interface PersimonPolicyParams {
  name: string;
  description?: string;
  error: PersimonErrorParams;
  resolve(
    context: PersimonContext,
    resolve: PersimonPolicyResolver
  ): Promise<PersimonPolicyResponse>;
}

export class PersimonPolicy {
  name: string;
  description: string;
  error: PersimonError;

  constructor(params: PersimonPolicyParams) {
    this.name = params.name;
    this.description = params.description || params.name;

    this.resolve = async (context: PersimonContext) => {
      const resolver = {
        allow: PersimonPolicy.allow,
        deny: PersimonPolicy.deny,
      };

      return params.resolve(context, resolver).catch(async (e) => {
        console.error(e);
        return PersimonPolicy.deny();
      });
    };

    this.error = new PersimonError(params.error);
  }

  async resolve(context: PersimonContext) {
    // Overridden
    return new PersimonPolicyResponse(false);
  }

  static allow() {
    return new PersimonPolicyResponse(true);
  }

  static deny(error?: PersimonError) {
    return new PersimonPolicyResponse(error || false);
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
      const { isAllowed, error } = await policy.resolve(context);

      if (!isAllowed) {
        return error || policy.error;
      }
    }

    return true;
  }
}
