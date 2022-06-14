import { ApolloServer, ExpressContext } from "apollo-server-express";
import { json, raw, urlencoded } from "body-parser";
import express from "express";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "fs";
import depthLimit from "graphql-depth-limit";
import { applyMiddleware } from "graphql-middleware";
import { deny, shield } from "graphql-shield";
import { graphqlUploadExpress } from "graphql-upload";
import { createServer as createHTTPServer } from "http";
import { createServer as createHTTPSServer } from "https";
import { each, flatten, map, merge, reduce } from "lodash";
import { makeSchema, nullabilityGuardPlugin } from "nexus";
import { resolve } from "path";

import { PrismaClient } from "@prisma/client";

import generatePrismaSchema from "../lib/prisma/generatePrismaSchema";
import registerPrismaMiddleware from "../lib/prisma/registerPrismaMiddleware";
import { enhanceContext, enhanceReq } from "../lib/utils/reqUtils";
import { PersimonController } from "./Controller";
import { PersimonCron } from "./Cron";
import { PersimonError, unauthorizedError } from "./Error";
import { PersimonFile } from "./File";
import { PersimonModel } from "./Model";
import { PersimonModelBlueprint } from "./ModelBlueprint";
import { PersimonPolicy } from "./Policy";
import { PersimonRESTController } from "./RESTController";
import { PersimonScalar } from "./Scalar";
import { PersimonSeed } from "./Seed";
import { PersimonStruct } from "./Struct";

import type { Express } from "express";
import type { Server } from "http";
const { ApolloServerPluginDrainHttpServer } = require("apollo-server-core");

// Required `json-bigint-patch` in order to suport bigint serialization
// https://github.com/ardatan/json-bigint-patch
// https://www.graphql-scalars.dev/docs/scalars/big-int
require("json-bigint-patch");

/**
 * Configuration options for the Persimon App constructor
 *
 * @export
 * @interface PersimonParameters
 */
export interface PersimonParameters {
  verbose?: boolean;
  port: number;
  seed: boolean;
  jwtSecret?: string;
  sslKey?: string;
  sslCert?: string;
  depthLimit?: number;
  debug?: boolean;
}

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
 * Context passed to every GraphQL and Persimon resolver
 *
 * @export
 * @interface PersimonContext
 */
export interface PersimonContext {
  db: PrismaClient;
  req?: any;
  res?: any;
  user?: any;
  jwt?: PersimonAuthenticatedUser;
  verbose?: boolean;
  debug?: boolean;
}

/**
 * Interface for Express.Request.user
 */
declare global {
  namespace Express {
    interface Request {
      jwt?: PersimonAuthenticatedUser;
    }
  }
}

/**
 * Returns the absolute path for the client directory project
 * Do not confuse with path for _Persimon_ module
 * The later should be accessed resolving from `__dirname`
 *
 * @param {...string[]} relativePaths
 */
const getAbsolutePath = (...relativePaths: string[]) =>
  resolve(...relativePaths);

/**
 * Class for the global Persimon App
 * Starts an Express server on `port` with an Apollo Server
 * Also generates a Prisma schema
 *
 * @export
 * @class Persimon
 */
export class Persimon {
  port = 2000;
  hasErrors = false;
  depthLimit = 10;
  debug = false;
  verbose = false;

  // Checks if seed files might be executed
  seed = false;

  // Absolute path to Persimon dist files
  src = getAbsolutePath(".persimon/dist");
  lib = getAbsolutePath(__dirname, "../");
  uploads = getAbsolutePath("uploads");
  debugFolder = getAbsolutePath(".persimon/debug");
  downloadSlug = "file";

  // Loaded classes from Persimon and client
  models: PersimonModel[];
  controllers: PersimonController[];
  scalars: PersimonScalar[];
  policies: PersimonPolicy[];
  seeds: PersimonSeed[];
  restControllers: PersimonRESTController[];
  blueprintResolvers: any[];
  structs: PersimonStruct[];
  cronJobs: PersimonCron[];

  // Server classes
  app: Express = express();
  httpServer: Server;
  graphQLServer: ApolloServer<ExpressContext>;

  // Certs
  https: boolean = false;
  sslCert: string;
  sslKey: string;

  // Initial context passed to resolvers
  context: PersimonContext;

  // Global JWT secret
  static jwtSecret = "persimon";

  /**
   * @name constructor
   *
   * Initializes a new Persimon instance
   */
  constructor(params?: PersimonParameters) {
    if (params?.port) {
      this.port = params.port;
    }

    this.debug = Boolean(params?.debug);
    this.verbose = Boolean(params?.verbose);

    if (this.debug && !existsSync(this.debugFolder)) {
      mkdirSync(this.debugFolder);
    }

    if (params.jwtSecret) {
      Persimon.jwtSecret = params.jwtSecret;
    }

    if (params.sslCert && params.sslKey) {
      this.https = true;
      this.sslCert = readFileSync(getAbsolutePath(params.sslCert)).toString();
      this.sslKey = readFileSync(getAbsolutePath(params.sslKey)).toString();
    }

    if (params.depthLimit) {
      this.depthLimit = params.depthLimit;
    }

    PersimonFile.setPersimon(this);

    this.seed = Boolean(params?.seed);

    // Order here is important:
    // 1. Scalars are loaded, as they don't need models or controllers
    // 2. Policies are loaded, as they don't need models or controllers
    // 3. Models need policies to be populated so ModelBlueprints can be initialized
    // 4. Controllers need models and policies too
    this.scalars = PersimonScalar.getScalars(this);
    this.policies = PersimonPolicy.getPolicies(this);
    this.models = PersimonModel.getModels(this);
    this.structs = PersimonStruct.getStructs(this);
    this.controllers = PersimonController.getControllers(this);
    this.seeds = this.seed ? PersimonSeed.getSeeds(this) : [];
    this.restControllers = PersimonRESTController.getRESTControllers(this);
    this.cronJobs = PersimonCron.getCronJobs(this);

    // Checks for errors in any definition
    // If there is at least one error, Persimon is stopped
    if (this.getErrors()) {
      return;
    }

    this.registerExpressMiddleware();
  }

  /**
   * Starts both Express and Apollo Server
   *
   * @return {*}  {Promise<void>}
   * @memberof Persimon
   * @async
   */
  async start(): Promise<void> {
    this.httpServer = this.https
      ? createHTTPSServer(
          {
            key: this.sslKey,
            cert: this.sslCert,
          },
          this.app
        )
      : createHTTPServer(this.app);

    this.context = {
      db: new PrismaClient(),
      verbose: this.verbose,
      debug: this.debug,
    };

    // Explicitly close PrismaClient when process exits
    // https://www.prisma.io/docs/concepts/components/prisma-client/working-with-prismaclient/connection-management
    process.on("exit", () => {
      this.context.db.$disconnect();
    });

    registerPrismaMiddleware(this);

    const schema = this.generateGraphQLSchema();
    const shieldRules = this.getShieldRules();

    this.graphQLServer = new ApolloServer({
      schema: applyMiddleware(
        schema,
        shield(shieldRules, {
          fallbackRule: deny,
          fallbackError: unauthorizedError.toGraphQLError(),
          debug: this.debug,
        })
      ),

      // schema,

      formatError: (error) => {
        if (process.env.NODE_ENV !== "production") {
          console.error(error);
          console.error(error?.extensions);
        }

        return new PersimonError(error).toGraphQLError();
      },

      context: ({ req, res }) => {
        return enhanceContext(this.context, req, res);
      },

      plugins: [
        ApolloServerPluginDrainHttpServer({ httpServer: this.httpServer }),

        nullabilityGuardPlugin({
          fallbackValues: reduce(
            this.scalars,
            (memo, scalar) => ({
              ...memo,
              [scalar.nexusTypeName]: () => scalar.fallback,
            }),
            {}
          ),
        }),
      ],

      validationRules: [depthLimit(this.depthLimit)],

      // introspection: isDevelopment,

      // playground: isDevelopment,
    });

    await this.graphQLServer.start();

    this.graphQLServer.applyMiddleware({
      app: this.app,
      // cors: corsConfiguration,
      // path: "/path/to/graphql/api"
    });

    const port = this.port;

    await new Promise<void>((resolve) =>
      this.httpServer.listen({ port }, resolve)
    );

    if (this.seed) {
      await PersimonSeed.seedData(this);
    }

    PersimonCron.startJobs(this);

    console.log(
      `\n🍊 Server ready at ${this.https ? "https" : "http"}://localhost:${
        this.port
      }${this.graphQLServer.graphqlPath}. Enjoy!`
    );
  }

  /**
   * Generates the Prisma Schema into `.persimon/schema.prisma`
   * This function needs to be called prior to starting the server, since a Prisma Schema needs
   * to be generated to `prisma generate` the schema and typedefs into `@prisma/client`.
   *
   * @memberof Persimon
   * @async
   */
  generatePrismaSchema() {
    generatePrismaSchema(this);
  }

  generateGraphQLSchema() {
    // Try to get .prettierrc.json from root if it exists. Otherwise, ignore it
    const prettierConfig = resolve(__dirname, "../../.prettierrc.json");

    return makeSchema({
      ...(existsSync(prettierConfig) ? { prettierConfig } : {}),
      types: [
        // Order is important!
        ...PersimonError.getStaticNexusTypeDefs(),
        ...PersimonModelBlueprint.getStaticNexusTypeDefs(),
        ...flatten(map(this.scalars, (s) => s.getNexusTypeDefs())),
        ...flatten(map(this.models, (m) => m.getNexusTypeDefs())),
        ...flatten(map(this.structs, (s) => s.getNexusTypeDefs())),
        ...flatten(map(this.controllers, (c) => c.getNexusTypeDefs())),
      ],

      outputs: {
        schema: getAbsolutePath(".persimon/schema.graphql"),
      },
    });
  }

  getErrors(silent = false) {
    const modelErrors = PersimonModel.getErrors(this.models, silent);

    this.hasErrors = modelErrors;

    return this.hasErrors;
  }

  getShieldRules() {
    const rules = [
      PersimonController.getShieldRules(this),
      PersimonModel.getShieldRules(this),
      PersimonScalar.getShieldRules(this),
      PersimonStruct.getShieldRules(this),
    ];

    const computedRules = reduce(rules, (memo, rule) => merge(memo, rule), {});

    if (this.debug) {
      writeFileSync(
        getAbsolutePath(".persimon/debug/rules.json"),
        JSON.stringify(computedRules)
      );

      console.log("SHIELD RULES:");
      console.log(computedRules);
    }

    return computedRules;
  }

  registerExpressMiddleware() {
    // JWT decoding middleware
    this.app.use((req: any, res, next) => {
      req = enhanceReq(req);
      return next();
    });

    // File Upload middleware via GraphQL
    // TODO Config for maxFileSize and maxFiles
    this.app.use(graphqlUploadExpress());

    // Body parsers
    this.app.use(urlencoded({ extended: true }));
    this.app.use(json());
    this.app.use(raw());

    // REST Controllers
    each(this.restControllers, (controller) => {
      controller.registerMiddleware(this);
    });
  }
}
