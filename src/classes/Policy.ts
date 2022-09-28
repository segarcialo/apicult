import { GraphQLError, GraphQLResolveInfo } from "graphql";
import { allow, and, deny, IRule as GraphQLShieldRule, rule } from "graphql-shield";
import { compact, find, first, isEmpty, map, reduce } from "lodash";

import getFilesOfType from "../lib/utils/getFilesOfType";
import { unauthorizedGraphQLResponse } from "./Responses";

import type { Persimon, Context } from "./Persimon";

export type PolicyList = Policy[] | boolean;

export type PolicyNamesList = string[] | boolean;

export type PolicyArgs = Record<string, any>;

export type PolicyCache =
  /* `no_cache`: Prevents rules from being cached */
  | "no_cache"
  /* `strict`: Use when rule relies on parent or args parameter as well (field specific modifications) */
  | "strict"
  /* `contextual`: Use when rule only relies on context parameter (useful for authentication) */
  | "contextual";

/**
 * Parameters for Policy constructor
 */
export interface PolicyParams {
  /**
   * Name of the policy.
   *
   * This name will be referred to by Controllers and Models.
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
  error?: GraphQLError;

  /**
   * https://graphql-shield.vercel.app/docs/rules#cache
   *
   * GraphQL Shield uses a caching mechanism to evaluate rules more efficiently.
   * Since rules are evaluated on *per-field basis, this is a crucial component
   * that makes graphql-shield fast.
   */
  cache?: PolicyCache;

  /**
   * Function to execute whenever the policy needs to be checked.
   * It must return `true` to allow, `false` to deny with a default Unauthorized error
   * or throw an error to return a custom error
   */
  resolve(
    parent: any,
    args: PolicyArgs,
    context: Context,
    info: GraphQLResolveInfo
  ): Promise<boolean>;
}

export class Policy {
  name: string;
  description: string;
  cache: PolicyCache;
  error: GraphQLError;
  rule: GraphQLShieldRule;

  constructor(params: PolicyParams) {
    this.name = params.name;
    this.description = params.description || params.name;

    this.error = params.error || unauthorizedGraphQLResponse();

    this.cache = params.cache || "no_cache";
    this.resolve = params.resolve;

    this.rule = rule(this.name, {
      cache: this.cache,
    })(async (...args) => {
      const isAllowed = await this.resolve(...args);

      if (isAllowed) {
        return true;
      }

      throw this.error;
    });
  }

  async resolve(
    parent: any,
    args: PolicyArgs,
    context: Context,
    info: GraphQLResolveInfo
  ): Promise<boolean> {
    // Overridden
    return false;
  }

  static getPolicies(persimon: Persimon) {
    return <Policy[]>getFilesOfType([persimon.distDir], ["policy"]);
  }

  static hydratePolicies(
    persimon: Persimon,
    policyNames: PolicyNamesList
  ): PolicyList {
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

        return [...memo, foundPolicy];
      },
      []
    ) as Policy[];
  }

  static mergePolicies(policies1: PolicyList, policies2: PolicyList) {
    if (typeof policies1 === "boolean") {
      return policies1 ? policies2 : false;
    }

    if (typeof policies2 === "boolean") {
      return policies2 ? policies1 : false;
    }

    return compact([...policies1, ...policies2]);
  }

  static toPolicyRules(policies: PolicyList) {
    if (typeof policies === "boolean") {
      return policies ? allow : deny;
    }

    const rules = map(policies, (p) => p.rule);

    if (isEmpty(rules)) {
      return deny;
    }

    if (rules.length === 1) {
      return first(rules);
    }

    return and(...rules);
  }

  static async isAllowed(
    policies: PolicyList = false,
    args: any,
    context: Context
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
