import getFilesOfType from "../lib/utils/getFilesOfType";
import { reduce, find } from "lodash";

import { PersimonError, unauthorizedError } from "./Error";

import type { GraphQLError } from "graphql";
import type { Persimon, PersimonContext } from "./Persimon";
import type { PersimonErrorParams } from "./Error";

/**
 * Parameters for PersimonPolicy constructor
 */
export interface PersimonPolicyParams {
  /**
   * Name of the policy.
   *
   * This name will be referred to by PersimonControllers and PersimonModels.
   */
  name: string;

  /**
   * Optional description for the policy.
   */
  description?: string;

  /**
   * Custom error to return when the policy is denied.
   *
   * If none is provided, a default `UNAUTHORIZED` error is returned.
   */
  error?: PersimonErrorParams;

  /**
   * Function to execute whenever the policy needs to be checked.
   * It must return `true` to allow, `false` to deny with a default Unauthorized error
   * or throw an error to return a custom error
   *
   * @param context PersimonContext
   */
  resolve(context: PersimonContext): Promise<boolean>;
}

export class PersimonPolicy {
  name: string;
  description: string;

  error: PersimonError;

  constructor(params: PersimonPolicyParams) {
    this.name = params.name;
    this.description = params.description || params.name;

    this.resolve = async (context: PersimonContext) => params.resolve(context);

    this.error = params.error
      ? new PersimonError(params.error)
      : unauthorizedError;
  }

  async resolve(context: PersimonContext) {
    // Overridden
    return false;
  }

  static getPolicies(persimon: Persimon) {
    return <PersimonPolicy[]>getFilesOfType([persimon.src], "policy");
  }

  static async validate(
    context: PersimonContext,
    policies: (PersimonPolicy | boolean)[]
  ): Promise<GraphQLError> {
    for (let i = 0; i < policies.length; i++) {
      const policy = policies[i];

      if (typeof policy === "boolean") {
        if (!policy) {
          return unauthorizedError.toGraphQLError();
        }
        continue;
      }

      try {
        const isAllowed = await policy.resolve(context);

        if (!isAllowed) {
          return (policy.error || unauthorizedError).toGraphQLError();
        }
      } catch (e) {
        throw new PersimonError(e).toGraphQLError();
      }
    }
  }

  static hydratePolicies(persimon: Persimon, policyNames: string[] | boolean) {
    if (typeof policyNames === "boolean") {
      return [policyNames];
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
