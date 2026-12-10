import chalk from "chalk";
import cors from "cors";
import express, { json, raw, urlencoded } from "express";
import { existsSync, readFileSync, writeFileSync } from "fs";
import { GraphQLError } from "graphql";
import depthLimit from "graphql-depth-limit";
import { applyMiddleware } from "graphql-middleware";
import { deny, shield } from "graphql-shield";
import { graphqlUploadExpress } from "graphql-upload";
import { createServer as createHTTPServer } from "http";
import { createServer as createHTTPSServer } from "https";
import {
  compact,
  each,
  flatten,
  has,
  isArray,
  map,
  merge,
  reduce,
  template,
} from "lodash";
import { makeSchema, nullabilityGuardPlugin } from "nexus";
import { resolve } from "path";
import swaggerUi from "swagger-ui-express";

import apolloLogPlugin from "@/lib/apollo/apolloLogPlugin";
import downloadPrismaMirrorFile from "@/lib/prisma/downloadPrismaMirrorFile";
import { stringify } from "@/lib/utils/object";
import { enhanceContext, enhanceReq } from "@/lib/utils/reqUtils";
import { ApolloServer } from "@apollo/server";
// Apollo Server 5 no longer ships the Express integration
import { expressMiddleware } from "@as-integrations/express4";
import { ApolloServerPluginDrainHttpServer } from "@apollo/server/plugin/drainHttpServer";
import { ApolloServerPluginLandingPageProductionDefault } from "@apollo/server/plugin/landingPage/default";

import { Apicult, Context, log } from "./Apicult";
import { ApicultError } from "./ApicultError";
import { Controller } from "./Controller";
import { Model } from "./Model";
import { ModelBlueprint } from "./ModelBlueprint";
import {
  forbiddenGraphQLResponse,
  GraphQLMessages,
  notFoundHttpResponse,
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
 * @interface ApicultAuthenticatedUser
 */
export interface ApicultAuthenticatedUser {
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
      jwt?: ApicultAuthenticatedUser;
    }
  }
}

export interface ServerParams {
  apicult: Apicult;
}

export class Server {
  url: string;
  app: Express;
  port: number;
  httpServer: HttpServer;
  graphQLServer: ApolloServer<Context>;
  prismaMirrorApp: Express;
  prismaMirrorServer: HttpServer;
  apicult: Apicult;
  isPrismaMirrorStarted: boolean;
  corsOrigin: string;

  constructor(params: ServerParams) {
    this.apicult = params.apicult;
    this.port = this.apicult.port;
    this.app = express();
    this.prismaMirrorApp = express();
    this.isPrismaMirrorStarted = false;

    const protocol = this.apicult.https ? "https" : "http";
    this.url = `${protocol}://localhost:${this.port}`;

    // Compute Cors
    this.corsOrigin = this.apicult.corsAllowedOrigins?.join(",");

    if (!this.apicult.corsAllowedOrigins) {
      if (this.apicult.isProduction) {
        log.info(
          `No allowed CORS origin was specified. Any request from a different origin will be rejected as environment is set to \`production\`.`
        );
      } else {
        log.warn(
          `No allowed CORS origin was specified. Requests from any origin will be accepted as it is a non-production environment.`
        );
        this.corsOrigin = "*";
      }
    }

    this.app.use(
      cors<cors.CorsRequest>({ origin: this.corsOrigin, credentials: true })
    );
  }

  /**
   * Get all policy rules from methods and fields in the GraphQl API
   */
  getGraphQLShieldRules() {
    const rules = [
      Scalar.getShieldRules(this.apicult),
      Model.getShieldRules(this.apicult),
      Struct.getShieldRules(this.apicult),
      Controller.getShieldRules(this.apicult),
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
        ...flatten(map(this.apicult.scalars, (s) => s.getNexusTypeDefs())),
        ...flatten(map(this.apicult.models, (m) => m.getNexusTypeDefs())),
        ...flatten(map(this.apicult.structs, (s) => s.getNexusTypeDefs())),
        ...flatten(map(this.apicult.controllers, (c) => c.getNexusTypeDefs())),
      ],

      outputs: {
        schema: this.apicult.graphqlSchemaFile,
      },
    });
  }

  generateOpenApiSchema() {
    const openApiModelSchemas = reduce(
      this.apicult.models,
      (memo, model) => {
        return merge(memo, model.getOpenApiModelSchema());
      },
      {} as Record<string, any>
    );

    const openApiStaticBlueprintSchemas =
      ModelBlueprint.getOpenApiStaticSchemas();

    const openApiRestEndpointSchemas = reduce(
      this.apicult.restEndpoints,
      (memo, restEndpoint) => {
        return merge(memo, restEndpoint.getOpenApiPathSchema());
      },
      {} as Record<string, any>
    );

    const openApiSchema = {
      openapi: "3.0.3",
      info: {
        title: this.apicult.packageJsonContent.name,
        description: this.apicult.packageJsonContent.description,
        termsOfService: "http://swagger.io/terms/",
      },
      servers: [{ url: this.url }],
      components: {
        schemas: merge(openApiStaticBlueprintSchemas, openApiModelSchemas),
      },
      paths: openApiRestEndpointSchemas,
    };

    writeFileSync(this.apicult.openApiSchemaFile, stringify(openApiSchema));

    return openApiSchema;
  }

  checkHttpsCertificates() {
    if (!this.apicult.https) {
      log.warn(
        "No SSL certificates were provided. Insecure HTTP server will be started."
      );
      return;
    }

    if (this.apicult.sslCert && !existsSync(this.apicult.sslCert)) {
      log.panic(
        `Provided SSL certificate file does not exist: ${this.apicult.sslCert}`
      );
      process.exit(1);
    }

    if (this.apicult.sslKey && !existsSync(this.apicult.sslKey)) {
      log.panic(
        `Provided SSL certificate key does not exist: ${this.apicult.sslKey}`
      );
      process.exit(1);
    }

    log.trace(
      "Secure HTTPS server will be started with provided certificate files:"
    );
    log.trace(`\t* Cert file: ${this.apicult.sslCert}`);
    log.trace(`\t* Cert key: ${this.apicult.sslKey}`);
  }

  /**
   * Start the server!
   */
  async start() {
    await this.checkHttpsCertificates();

    this.httpServer = this.apicult.https
      ? // HTTPS server
        createHTTPSServer(
          {
            key: readFileSync(this.apicult.sslKey, "utf8"),
            cert: readFileSync(this.apicult.sslCert, "utf8"),
          },
          this.app
        )
      : // HTTP server
        createHTTPServer(this.app);

    // Register all routes from RestEndpoints
    // Order is important: GraphQL must be first
    await this.startGraphQlServer();
    await this.startHttpServer();
  }

  async startGraphQlServer() {
    // Apply file upload middleware for GraphQL
    // TODO Config for maxFileSize and maxFiles
    this.app.use(graphqlUploadExpress());

    this.app.use((err, req, res, next) => {
      log.error(err?.stack);
      next(err);
    });

    const schema = this.generateGraphQLSchema();
    const shieldRules = this.getGraphQLShieldRules();

    // Create the Apollo Server instance and apply shield rules
    this.graphQLServer = new ApolloServer<Context>({
      cache: "bounded",

      csrfPrevention: true,

      // Apollo Server 5 answers variable coercion errors (i.e. a string for an
      // `Int` variable) with HTTP 400. Keep HTTP 200 as in Apollo Server 4 so
      // clients keep receiving them as GraphQL errors
      status400ForVariableCoercionErrors: false,

      schema: applyMiddleware(
        schema,
        shield(shieldRules, {
          allowExternalErrors: this.apicult.allowExternalErrors,
          fallbackRule: deny,
          fallbackError: forbiddenGraphQLResponse(),
          debug: !this.apicult.isProduction,
        })
      ),

      formatError: (error: any) => {
        // TODO https://www.apollographql.com/docs/apollo-server/data/errors

        // Create a new Server Error without stacktrace when in production
        if (this.apicult.isProduction) {
          log.debug(
            "Removing stacktrace of sent error as Apicult is in production mode"
          );
          return new GraphQLError(
            error?.message || GraphQLMessages.SERVER_ERROR,
            {
              extensions: {
                code: error.extensions.code,
              },
            }
          );
        }

        /**
         * If a non-GraphQLError error was thrown,
         * Apollo generates a new GraphQLError internally with all parameters
         * from the original error as error.extensions.exception
         *
         * If an ApicultError instance was thrown, then the error es treated as such
         */

        let sanitizedError = error;

        if (
          has(error, "extensions.exception.graphQLError") &&
          has(error, "extensions.exception.restError")
        ) {
          sanitizedError = (error.extensions.exception as ApicultError)
            .graphQLError;

          const stacktrace =
            // sanitizedError.extensions.stacktrace =
            error.extensions?.stacktrace ||
            error.extensions.exception?.stacktrace ||
            error.stack;

          sanitizedError.extensions.stacktrace = isArray(stacktrace)
            ? stacktrace.join("\n")
            : stacktrace;
        }

        return sanitizedError;
      },

      plugins: compact([
        ApolloServerPluginDrainHttpServer({ httpServer: this.httpServer }),

        nullabilityGuardPlugin({
          fallbackValues: reduce(
            this.apicult.scalars,
            (memo, scalar) => ({
              ...memo,
              [scalar.nexusTypeName]: () => scalar.fallback,
            }),
            {}
          ),
        }) as any,

        this.apicult.isProduction
          ? ApolloServerPluginLandingPageProductionDefault()
          : null,

        apolloLogPlugin(),
      ]),

      validationRules: [depthLimit(this.apicult.depthLimit)],

      introspection: !this.apicult.isProduction,
    });

    await this.graphQLServer.start();

    this.app.use(
      `/${this.apicult.graphqlEndpoint}`,
      json(),
      expressMiddleware(this.graphQLServer, {
        context: async ({ req }) => {
          return enhanceContext(this.apicult.context, req);
        },
      })
    );
  }

  async startHttpServer() {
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
    each(this.apicult.restEndpoints, (endpoint) => {
      endpoint.registerMiddleware(this.apicult);
    });

    const port = this.apicult.port;

    // Start Swagger and landing page if not in production
    if (!this.apicult.isProduction) {
      // Swagger
      const openApiSchema = this.generateOpenApiSchema();
      this.app.use(
        "/swagger",
        swaggerUi.serve,
        swaggerUi.setup(openApiSchema, {
          customCss:
            ".topbar img { content: url('/public/apicult_color_mini_logo.png'); }",
        })
      );

      // Landing
      this.app.use("/public", express.static(this.apicult.publicDir));

      this.app.use("/", (req, res) => {
        if (req.path !== "/") {
          return notFoundHttpResponse().send(res);
        }

        return res.sendFile(resolve(this.apicult.publicDir, "index.html"));
      });

      // Generate HTML
      const htmlTemplateContent = readFileSync(
        resolve(__dirname, "../boilerplates/html/index.html")
      );
      const renderedHtmlContent = template(htmlTemplateContent.toString())({
        environment: this.apicult.environment,
        name: this.apicult.packageJsonContent.name,
        description: this.apicult.packageJsonContent.description,
        version: this.apicult.packageJsonContent.version,
        graphqlEndpoint: this.apicult.graphqlEndpoint,
        swaggerEndpoint: this.apicult.swaggerEndpoint,
      });

      writeFileSync(
        resolve(this.apicult.publicDir, "index.html"),
        renderedHtmlContent
      );
    }

    await new Promise<void>((resolve) =>
      this.httpServer.listen({ port }, resolve)
    );
  }

  printWelcomeMessage() {
    log.info();
    log.info(`🔨 Environment: ${chalk.bold(this.apicult.environment)}`);
    log.info();

    if (!this.apicult.isProduction) {
      log.warn(
        "⚠️  Please, make sure you set environment to `production` when deploying to production,"
      );
      log.warn(
        "as non-production mode is potentially insecure and will expose sensitive API data."
      );
    }

    if (this.apicult.isProduction && !this.apicult.https) {
      log.warn("😱 Insecure HTTP server is running in production!");
      log.warn(
        "\tProvide SSL Certificate files to Apicult to run a secure HTTPS server!"
      );
      log.warn("\tRun `yarn apicult start --help` for more information.");
    }

    log.info();
    log.info(`🟢 Server is ready to accept connections. Enjoy your API! 🐝`);

    if (!this.apicult.isProduction) {
      log.info(` │`);
      log.info(` ├── Landing page`);
      log.info(` │    └── ${this.url}`);
      log.info(` │`);
      log.info(` ├── GraphQL Sandbox (Apollo Studio)`);
      log.info(` │    └── ${this.url}/${this.apicult.graphqlEndpoint}`);
      log.info(` │`);
      log.info(` └── REST Sandbox (Swagger)`);
      log.info(`      └── ${this.url}/${this.apicult.swaggerEndpoint}`);
    }

    log.info();
    if (this.corsOrigin === "*") {
      log.info(`Allowed origins: *`);
    } else if (!this.corsOrigin) {
      log.info(`Allowed origins: none`);
    } else {
      log.info(`Allowed origins: ${this.corsOrigin.split(",").join(", ")}`);
    }
  }

  async startPrismaMirrorServer(apicult: Apicult) {
    // If a mirror is defined, do not start localhost mirror server
    if (apicult.prismaEnginesMirror) {
      return;
    }

    if (this.isPrismaMirrorStarted) {
      log.trace(
        "Prisma Engines mirror already started, so it will not be started again."
      );
      return;
    }

    this.prismaMirrorApp.use((err, req, res, next) => {
      log.error(err?.stack);
      next(err);
    });

    this.prismaMirrorApp.get("*", async (req, res) => {
      const safeSubPath = req.url[0] === "/" ? req.url.slice(1) : req.url;
      log.trace(`Received Prisma Engines mirror request to ${req.url}`);

      try {
        const file = await downloadPrismaMirrorFile(apicult, safeSubPath);

        return res.download(file);
      } catch (e: any) {
        // Answer the Prisma CLI with an error instead of crashing Apicult
        log.error(
          `Could not get Prisma engine file ${req.url} from the mirror: ${e?.message || e}`
        );
        return res.status(502).send(`Could not get Prisma engine file ${req.url}`);
      }
    });

    // Only reachable from this machine. 127.0.0.1 instead of `localhost` so the
    // address is the same whether `localhost` resolves to IPv4 or IPv6
    process.env.PRISMA_ENGINES_MIRROR = `http://127.0.0.1:${apicult.prismaEnginesMirrorPort}`;
    this.prismaMirrorServer = createHTTPServer(this.prismaMirrorApp);

    await new Promise<void>((resolve) =>
      this.prismaMirrorServer.listen(
        { port: apicult.prismaEnginesMirrorPort, host: "127.0.0.1" },
        () => {
          log.trace(
            `Prisma Engines mirror server started on ${process.env.PRISMA_ENGINES_MIRROR}`
          );
          this.isPrismaMirrorStarted = true;
          return resolve();
        }
      )
    );
  }

  async stopPrismaMirrorServer() {
    if (!this.isPrismaMirrorStarted) {
      log.trace(
        "Prisma Engines mirror not started, so it will not be stopped."
      );
      return;
    }

    return new Promise<void>((resolve, reject) => {
      try {
        this.prismaMirrorServer.close(() => {
          log.trace(
            `Prisma Engine mirror server stopped on ${process.env.PRISMA_ENGINES_MIRROR}`
          );
          this.isPrismaMirrorStarted = false;
          return resolve();
        });
      } catch (err) {
        log.error(
          `Could not stop Prisma Engine mirror server on ${process.env.PRISMA_ENGINES_MIRROR}`
        );
        reject(err);
      }
    });
  }
}
