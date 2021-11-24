import getFilesOfType from "../lib/utils/getFilesOfType";
import { reduce, find } from "lodash";

import { PersimonError, unauthorizedError } from "./Error";

import type { GraphQLError } from "graphql";
import type { Persimon, PersimonContext } from "./Persimon";
import type { PersimonErrorParams } from "./Error";

/**
 * Response returned by `PersimonPOlicy.resolver`.
 *
 * It exists to enforce the user
 * to return a callback `resolver.allow()` or `resolver.deny()` in the policy
 * resolver instead of returning a boolean
 *
 * If an `error` parameter is provided, `success` parameter is ignored.
 *
 * * If an `{ error }` is provided, the policy is denied and the associated controller
 * that is using this policy will return it
 * * If `{ isAllowed: true }` is provided, the policy is allowed
 * * If `{ isAllowed: false }` is provided but no error is defined, the policy is also denied
 * and a default `UNAUTHORIZED` error is returned
 *
 * @class PersimonControllerResponse
 */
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

/**
 * Functions the resolver object has.
 *
 * * `.allow()` allows the policy.
 * * `.deny(error?)` denies the policy.
 */
export interface PersimonPolicyResolver {
  /**
   * Allows the policy
   */
  allow(): PersimonPolicyResponse;

  /**
   * Denies the policy
   *
   * @param {PersimonError} [error] Error to return to the controller. If none is provided, a default `UNAUTHORIZED` error is returned
   */
  deny(error?: PersimonError): PersimonPolicyResponse;
}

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
   *
   * @param context PersimonContext
   * @param resolve Object with `.allow()` and `.deny(error?)` methods that needs to be returned to fullfil the resolver.
   */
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
  ): Promise<GraphQLError> {
    for (let i = 0; i < policies.length; i++) {
      const policy = policies[i];
      const { isAllowed, error } = await policy.resolve(context);

      if (!isAllowed) {
        return (error || policy.error).toGraphQLError();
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
