import { allow, and, deny, IRule as GraphQLShieldRule, rule } from "graphql-shield";
import { compact, find, isEmpty, map, reduce } from "lodash";

import getFilesOfType from "../lib/utils/getFilesOfType";
import { PersimonError, unauthorizedError } from "./Error";

import type { Persimon, PersimonContext } from "./Persimon";
import type { PersimonErrorParams } from "./Error";

export type PersimonPolicyList = PersimonPolicy[] | boolean;

export type PersimonPolicyNamesList = string[] | boolean;

export type PersimonPolicyCache = "no_cache" | "strict" | "contextual";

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
   * https://graphql-shield.vercel.app/docs/rules#cache
   *
   * GraphQL Shield uses a caching mechanism to evaluate rules more efficiently.
   * Since rules are evaluated on *per-field basis, this is a crucial component
   * that makes graphql-shield fast. You can choose from three different caching options:
   *
   * * `no_cache` - prevents rules from being cached.
   * * `contextual` - use when rule only relies on context parameter (useful for authentication).
   * * `strict` - use when rule relies on parent or args parameter as well (field specific modifications).
   */
  cache?: PersimonPolicyCache;

  /**
   * Function to execute whenever the policy needs to be checked.
   * It must return `true` to allow, `false` to deny with a default Unauthorized error
   * or throw an error to return a custom error
   *
   * @param context PersimonContext
   */
  resolve(
    parent: any,
    args: any,
    context: PersimonContext,
    info: any
  ): Promise<boolean>;
}

export class PersimonPolicy {
  name: string;
  description: string;
  cache: PersimonPolicyCache;
  error: PersimonError;
  rule: GraphQLShieldRule;

  constructor(params: PersimonPolicyParams) {
    this.name = params.name;
    this.description = params.description || params.name;

    this.error = params.error
      ? new PersimonError(params.error)
      : unauthorizedError;

    this.cache = params.cache || "no_cache";
    this.resolve = params.resolve;

    this.rule = rule({ cache: this.cache })(this.resolve);
  }

  async resolve(
    parent: any,
    args: any,
    context: PersimonContext,
    info: any
  ): Promise<boolean> {
    // Overridden
    return false;
  }

  static getPolicies(persimon: Persimon) {
    return <PersimonPolicy[]>getFilesOfType([persimon.src], "policy");
  }

  static hydratePolicies(
    persimon: Persimon,
    policyNames: PersimonPolicyNamesList
  ): PersimonPolicyList {
    if (typeof policyNames === "boolean") {
      return policyNames;
    }

    return reduce(
      policyNames,
      (memo, policyName) => {
        const foundPolicy = find(
          persimon.policies,
          (p) => p.name === policyName
        );

        if (!foundPolicy) {
          console.error(`Policy ${policyName} does not exist.`);
          return memo;
        }

        if (persimon.debug) {
          console.debug(
            `Policy ${foundPolicy.name} found for policyName ${policyName}.`
          );
        }

        return [...memo, foundPolicy];
      },
      []
    ) as PersimonPolicy[];
  }

  static mergePolicies(
    policies1: PersimonPolicyList,
    policies2: PersimonPolicyList
  ) {
    if (typeof policies1 === "boolean") {
      return policies1 ? policies2 : false;
    }

    if (typeof policies2 === "boolean") {
      return policies2 ? policies1 : false;
    }

    return compact([...policies1, ...policies2]);
  }

  static toPolicyRules(policies: PersimonPolicyList) {
    if (typeof policies === "boolean") {
      return policies ? allow : deny;
    }

    const rules = map(policies, (p) => p.rule);

    if (isEmpty(rules)) {
      return deny;
    }

    return and(...rules);
  }

  static async isAllowed(
    policies: PersimonPolicyList = false,
    args: any,
    context: PersimonContext
  ): Promise<boolean> {
    if (typeof policies === "boolean") {
      return policies;
    }

    for (let i = 0; i < policies.length; i++) {
      const isAllowed = await policies[i]
        .resolve(null, args, context, null)
        .catch((e) => {
          console.error(`Policy ${policies[i].name} threw an error:`);
          console.error(e);
          return false;
        });

      if (!isAllowed) {
        return false;
      }
    }

    return true;
  }
}
