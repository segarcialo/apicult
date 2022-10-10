import {
  ApolloServerPluginDrainHttpServer,
  ApolloServerPluginLandingPageDisabled,
} from "apollo-server-core";
import { ApolloServer, ExpressContext } from "apollo-server-express";
import express, { json, raw, urlencoded } from "express";
import { existsSync } from "fs";
import depthLimit from "graphql-depth-limit";
import { applyMiddleware } from "graphql-middleware";
import { deny, shield } from "graphql-shield";
import { graphqlUploadExpress } from "graphql-upload";
import { createServer as createHTTPServer } from "http";
import { createServer as createHTTPSServer } from "https";
import { compact, each, flatten, map, merge, reduce } from "lodash";
import { makeSchema, nullabilityGuardPlugin } from "nexus";
import { resolve } from "path";

import registerPrismaMiddleware from "@/lib/prisma/registerPrismaMiddleware";
import { enhanceContext, enhanceReq } from "@/lib/utils/reqUtils";

import { Controller } from "./Controller";
import { Model } from "./Model";
import { ModelBlueprint } from "./ModelBlueprint";
import { Persimon } from "./Persimon";
import {
  forbiddenGraphQLResponse,
  serverErrorGraphQLResponse,
} from "./Responses";
import { Scalar } from "./Scalar";
import { Struct } from "./Struct";

import type { Server as HttpServer } from "http";
import type { Express } from "express";

// Require `json-bigint-patch` to support bigint serialization
// https://github.com/ardatan/json-bigint-patch
// https://www.graphql-scalars.dev/docs/scalars/big-int
require("json-bigint-patch");
/**
 * Interface for the JWT user session object
 *
 * @interface PersimonAuthenticatedUser
 */
export interface PersimonAuthenticatedUser {
  raw: string;
  payload: any;
  iat: Date;
  exp: Date;
}

/**
 * Interface for Express.Request.user
 */
declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      jwt?: PersimonAuthenticatedUser;
    }
  }
}

export interface ServerParams {
  persimon: Persimon;
}

export class Server {
  app: Express;
  httpServer: HttpServer;
  graphQLServer: ApolloServer<ExpressContext>;
  persimon: Persimon;

  constructor(params: ServerParams) {
    this.app = express();
    this.persimon = params.persimon;
  }

  /**
   * Register every RestEndpoint in the server to their route
   */
  registerRestEndpoints() {
    // JWT decoding middleware
    this.app.use((req: any, res, next) => {
      req = enhanceReq(req);
      return next();
    });

    // Body parsers
    this.app.use(urlencoded({ extended: true }));
    this.app.use(json());
    this.app.use(raw());

    // REST Controllers
    each(this.persimon.restEndpoints, (endpoint) => {
      endpoint.registerMiddleware(this.persimon);
    });
  }

  /**
   * Get all policy rules from methods and fields in the GraphQl API
   */
  getGraphQLShieldRules() {
    const rules = [
      Controller.getShieldRules(this.persimon),
      Model.getShieldRules(this.persimon),
      Scalar.getShieldRules(this.persimon),
      Struct.getShieldRules(this.persimon),
    ];

    const computedRules = reduce(rules, (memo, rule) => merge(memo, rule), {});

    return computedRules;
  }

  /**
   * Generate the own GraphQL schema from Model definitions
   */
  generateGraphQLSchema() {
    // Try to get .prettierrc.json from root if it exists. Otherwise, ignore it
    const prettierConfig = resolve(__dirname, "../../.prettierrc.json");

    return makeSchema({
      ...(existsSync(prettierConfig) ? { prettierConfig } : {}),
      types: [
        // Order is important!
        ...ModelBlueprint.getStaticNexusTypeDefs(),
        ...flatten(map(this.persimon.scalars, (s) => s.getNexusTypeDefs())),
        ...flatten(map(this.persimon.models, (m) => m.getNexusTypeDefs())),
        ...flatten(map(this.persimon.structs, (s) => s.getNexusTypeDefs())),
        ...flatten(map(this.persimon.controllers, (c) => c.getNexusTypeDefs())),
      ],

      outputs: {
        schema: this.persimon.graphqlSchemaFile,
      },
    });
  }

  /**
   * Start the server!
   */
  async start() {
    this.httpServer = this.persimon.https
      ? // HTTPS server
        createHTTPSServer(
          {
            key: this.persimon.sslKey,
            cert: this.persimon.sslCert,
          },
          this.app
        )
      : // HTTP server
        createHTTPServer(this.app);

    // Register Prisma middleware for soft deletes and returning records
    registerPrismaMiddleware(this.persimon);

    // Register all routes from RestEndpoints
    this.registerRestEndpoints();

    // Apply file upload middleware for GraphQL
    // TODO Config for maxFileSize and maxFiles
    this.app.use(graphqlUploadExpress());

    const schema = this.generateGraphQLSchema();
    const shieldRules = this.getGraphQLShieldRules();

    // Create the Apollo Server instance and apply shield rules
    this.graphQLServer = new ApolloServer({
      cache: "bounded",
      schema: applyMiddleware(
        schema,
        shield(shieldRules, {
          allowExternalErrors: this.persimon.environment === "development",
          fallbackRule: deny,
          fallbackError: forbiddenGraphQLResponse(),
          debug: this.persimon.debug,
        })
      ),

      formatError: (error) => {
        Persimon.log.error(error);

        if (error.extensions?.stacktrace) {
          Persimon.log.error(error.extensions.stacktrace);
        }

        return this.persimon.isProduction
          ? serverErrorGraphQLResponse()
          : error;
      },

      context: ({ req, res }) => {
        return enhanceContext(this.persimon.context, req);
      },

      plugins: compact([
        ApolloServerPluginDrainHttpServer({ httpServer: this.httpServer }),

        nullabilityGuardPlugin({
          fallbackValues: reduce(
            this.persimon.scalars,
            (memo, scalar) => ({
              ...memo,
              [scalar.nexusTypeName]: () => scalar.fallback,
            }),
            {}
          ),
        }) as any,

        this.persimon.isProduction
          ? ApolloServerPluginLandingPageDisabled()
          : null,
      ]),

      validationRules: [depthLimit(this.persimon.depthLimit)],

      introspection: !this.persimon.isProduction,
    });

    await this.graphQLServer.start();

    this.graphQLServer.applyMiddleware({
      app: this.app,
      // cors: corsConfiguration,
      // path: "/path/to/graphql/api"
    });

    const port = this.persimon.port;

    await new Promise<void>((resolve) =>
      this.httpServer.listen({ port }, resolve)
    );
  }

  printWelcomeMessage() {
    const url = `${this.persimon.https ? "https" : "http"}://localhost:${
      this.persimon.port
    }${this.graphQLServer.graphqlPath}`;

    Persimon.log.info();
    Persimon.log.info(`🔨 Environment: ${this.persimon.environment}`);
    Persimon.log.info();

    if (!this.persimon.isProduction) {
      Persimon.log.warn(
        "⚠️  Please, make sure you set environment to `production` when deploying to production,"
      );
      Persimon.log.warn(
        "as non-production mode is potentially insecure and will expose sensitive API data."
      );
    }

    Persimon.log.info();
    Persimon.log.info(`🍊 Server ready at ${url}. Enjoy!`);
  }
}
