import { existsSync, mkdirSync, readFileSync } from "fs";
import { resolve } from "path";

import { PrismaClient } from "@prisma/client";

import { fixSequences } from "../lib/prisma/fixSequences";
import generatePrismaSchema from "../lib/prisma/generatePrismaSchema";
import { Controller } from "./Controller";
import { Cron } from "./Cron";
import { File } from "./File";
import { Model } from "./Model";
import { Policy } from "./Policy";
import { RestEndpoint } from "./RestEndpoint";
import { Scalar } from "./Scalar";
import { Seed } from "./Seed";
import { Server } from "./Server";
import { Struct } from "./Struct";

/**
 * Context passed to every GraphQL and Persimon resolver
 *
 * @export
 * @interface Context
 */
export interface Context {
  db: PrismaClient;
  req?: any;
  user?: any;
  jwt?: PersimonAuthenticatedUser;
  verbose?: boolean;
  debug?: boolean;
}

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
  fixSequences: boolean;
  jwtSecret?: string;
  sslKey?: string;
  sslCert?: string;
  depthLimit?: number;
  debug?: boolean;
  srcDir?: string;
  distDir?: string;
  schemaDir?: string;
  uploadsDir?: string;
  migrationsDir?: string;
  tsConfig?: string;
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
 * Class for the global Persimon App
 * Starts an Express server on `port` with an Apollo Server
 * Also generates a Prisma schema
 *
 * @export
 * @class Persimon
 */
export class Persimon {
  server: Server;
  context: Context;
  port: number;
  depthLimit: number;

  hasErrors = false;
  debug = false;
  verbose = false;

  // Checks if seed files might be executed
  seed = false;
  fixSequences = false;

  // Folder and file paths
  srcDir: string;
  distDir: string;
  schemaDir: string;
  uploadsDir: string;
  migrationsDir: string;
  moduleDir: string;
  tsConfig: string;
  graphqlSchemaFile: string;
  prismaSchemaFile: string;

  // Loaded classes from Persimon and client
  models: Model[];
  controllers: Controller[];
  scalars: Scalar[];
  policies: Policy[];
  seeds: Seed[];
  restEndpoints: RestEndpoint[];
  blueprintResolvers: any[];
  structs: Struct[];
  cronJobs: Cron[];

  // Certs
  https = false;
  sslCert: string;
  sslKey: string;

  // Global JWT secret
  static jwtSecret: string;

  /**
   * @name constructor
   *
   * Initializes a new Persimon instance
   */
  constructor(params?: PersimonParameters) {
    this.port = params?.port || 2000;

    this.debug = Boolean(params?.debug);
    this.verbose = Boolean(params?.verbose);
    this.seed = Boolean(params?.seed);
    this.fixSequences = Boolean(params?.fixSequences) || this.seed;

    Persimon.jwtSecret = params.jwtSecret || "persimon";

    if (params.sslCert && params.sslKey) {
      this.https = true;
      this.sslCert = readFileSync(resolve(params.sslCert)).toString();
      this.sslKey = readFileSync(resolve(params.sslKey)).toString();
    }

    this.depthLimit = params.depthLimit || 10;

    this.srcDir = params.srcDir ? resolve(params.srcDir) : resolve("src");

    if (!existsSync(this.srcDir)) {
      mkdirSync(this.srcDir, { recursive: true });
    }

    this.schemaDir = resolve(
      params.schemaDir || "node_modules/.persimon/schemas"
    );

    if (!existsSync(this.schemaDir)) {
      mkdirSync(this.schemaDir, { recursive: true });
    }

    this.graphqlSchemaFile = resolve(this.schemaDir, "schema.graphql");
    this.prismaSchemaFile = resolve(this.schemaDir, "schema.prisma");

    this.distDir = resolve(params.distDir || "node_modules/.persimon/dist");

    if (!existsSync(this.distDir)) {
      mkdirSync(this.distDir, { recursive: true });
    }

    this.uploadsDir = resolve(params.uploadsDir || "uploads");

    if (!existsSync(this.uploadsDir)) {
      mkdirSync(this.uploadsDir, { recursive: true });
    }

    this.migrationsDir = resolve(params.migrationsDir || "migrations");

    if (!existsSync(this.migrationsDir)) {
      mkdirSync(this.migrationsDir, { recursive: true });
    }

    this.tsConfig = resolve(params.tsConfig || "tsconfig.json");

    this.moduleDir = resolve(__dirname, "../");

    File.setPersimon(this);

    // Order here is important:
    // 1. Scalars are loaded, as they don't need models or controllers
    // 2. Policies are loaded, as they don't need models or controllers
    // 3. Models need policies to be populated so ModelBlueprints can be initialized
    // 4. Controllers need models and policies too
    this.scalars = Scalar.getScalars(this);
    this.policies = Policy.getPolicies(this);
    this.models = Model.getModels(this);
    this.structs = Struct.getStructs(this);
    this.controllers = Controller.getControllers(this);
    this.seeds = this.seed ? Seed.getSeeds(this) : [];
    this.restEndpoints = RestEndpoint.getRestEndpoints(this);
    this.cronJobs = Cron.getCronJobs(this);

    // Checks for errors in any definition
    // If there is at least one error, Persimon is stopped
    if (this.getErrors()) {
      return;
    }
  }

  /**
   * Starts all the good stuff!
   *
   * @return {*}  {Promise<void>}
   * @memberof Persimon
   * @async
   */
  async start(): Promise<void> {
    if (!existsSync(this.prismaSchemaFile)) {
      this.generatePrismaSchema();
    }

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

    this.server = new Server({ persimon: this });

    // Starts the actual HTTP(s) server
    await this.server.start();

    await Seed.seedData(this);
    await Cron.startJobs(this);
    await fixSequences(this);

    this.server.printWelcomeMessage();
  }

  /**
   * Generates the Prisma Schema into `node_modules/.persimon/schema.prisma` (or custom prisma.schemaDir)
   * This function needs to be called prior to starting the server, since a Prisma Schema needs
   * to be generated to `prisma generate` the schema and typedefs into `@prisma/client`.
   *
   * @memberof Persimon
   * @async
   */
  generatePrismaSchema() {
    generatePrismaSchema(this);
  }

  getErrors(silent = false) {
    const modelErrors = Model.getErrors(this.models, silent);

    this.hasErrors = modelErrors;

    return this.hasErrors;
  }
}
