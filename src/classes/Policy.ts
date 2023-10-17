import { GraphQLError, GraphQLResolveInfo } from "graphql";
import {
  allow,
  and,
  deny,
  IRule as GraphQLShieldRule,
  rule,
} from "graphql-shield";
import { compact, find, first, isEmpty, map, reduce } from "lodash";

import getFilesOfType from "@/lib/utils/getFilesOfType";

import { Apicult, Context, log } from "./Apicult";
import {
  forbiddenGraphQLResponse,
  unauthorizedGraphQLResponse,
} from "./Responses";

export type PolicyList = Policy[] | boolean;

export type PolicyNamesList = string[] | boolean;

export type PolicyArgs = Record<string, any>;

export type PolicyCache = "no_cache" | "strict" | "contextual";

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
   * If none is provided, a default `FORBIDDEN` error is returned.
   */
  error?: GraphQLError;

  /**
   * https://graphql-shield.vercel.app/docs/rules#cache
   *
   * GraphQL Shield uses a caching mechanism to evaluate rules more efficiently.
   * Since rules are evaluated on *per-field basis, this is a crucial component
   * that makes graphql-shield fast.
   *
   * * `no_cache`: Prevents rules from being cached
   * * `strict`: Use when rule relies on parent or args parameter as well (field specific modifications)
   * * `contextual`: Use when rule only relies on context parameter (useful for authentication)
   */
  cache?: PolicyCache;

  /**
   * Function to execute whenever the policy needs to be checked.
   * It must return `true` to allow or `false` to deny with a default FORBIDDEN error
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
  rule: GraphQLShieldRule;

  constructor(params: PolicyParams) {
    this.name = params.name;
    this.description = params.description || params.name;

    params.error || forbiddenGraphQLResponse();

    this.cache = params.cache || "no_cache";
    this.resolve = params.resolve;

    this.rule = rule(this.name, {
      cache: this.cache,
    })(async (...args) => {
      const isAllowed = await this.resolve(...args);

      const context = args[2];

      if (isAllowed) {
        return true;
      }

      // Throw Unauthorized if not allowed and no session
      if (!isAllowed && !context?.session) {
        throw params.error || unauthorizedGraphQLResponse();
      }

      // Throw forbidden elsewhere
      throw params.error || forbiddenGraphQLResponse();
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

  static getPolicies(apicult: Apicult) {
    return <Policy[]>getFilesOfType({
      dirs: [apicult.distDir],
      types: ["policy"],
      serializeName(object) {
        return object.name;
      },
    });
  }

  static hydratePolicies(
    apicult: Apicult,
    policyNames: PolicyNamesList
  ): PolicyList {
    if (typeof policyNames === "boolean") {
      return policyNames;
    }

    return reduce(
      policyNames,
      (memo, policyName) => {
        const foundPolicy = find(
          apicult.policies,
          (p) => p.name === policyName
        );

        if (!foundPolicy) {
          log.error(`Policy ${policyName} does not exist`);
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
          log.error(`Policy ${policies[i].name} threw an error:`);
          log.error(e);
          return false;
        });

      if (!isAllowed) {
        return false;
      }
    }

    return true;
  }
}
