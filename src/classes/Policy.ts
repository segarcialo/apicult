import getFilesOfType from "../lib/utils/getFilesOfType";
import { reduce, find } from "lodash";

import { PersimonError, unauthorizedError } from "./Error";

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
  error?: PersimonErrorParams;
  resolve(
    context: PersimonContext,
    resolve: PersimonPolicyResolver
  ): Promise<PersimonPolicyResponse>;
}

export class PersimonPolicy {
  name: string;
  description: string;

  error: PersimonError;

  static unauthorizedError = unauthorizedError;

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

    this.error = params.error
      ? new PersimonError(params.error)
      : PersimonPolicy.unauthorizedError;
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
    return <PersimonPolicy[]>getFilesOfType([persimon.src], "policy");
  }

  static async validate(
    context: PersimonContext,
    policies: PersimonPolicy[]
  ): Promise<PersimonError> {
    for (let i = 0; i < policies.length; i++) {
      const policy = policies[i];
      const { isAllowed, error } = await policy.resolve(context);

      if (!isAllowed) {
        return error || policy.error;
      }
    }
  }

  static hydratePolicies(persimon: Persimon, policyNames: string[] | boolean) {
    if (typeof policyNames === "boolean") {
      return [
        new PersimonPolicy({
          name: policyNames ? "__allow" : "__deny",
          resolve: async () => new PersimonPolicyResponse(policyNames),
        }),
      ];
    }

    return reduce(
      policyNames,
      (memo, policyName) => {
        const foundPolicy = find(
          persimon.policies,
          (p) => p.name === policyName
        );

        if (!foundPolicy) {
          // TODO Warn if a policy does not exist
          return memo;
        }

        return [...memo, foundPolicy];
      },
      []
    );
  }
}
