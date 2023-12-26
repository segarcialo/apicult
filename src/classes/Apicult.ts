import chalk from "chalk";
import { existsSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";

import { Controller } from "@/classes/Controller";
import { Cron } from "@/classes/Cron";
import { Log, LogLevel } from "@/classes/Log";
import { Model } from "@/classes/Model";
import { Policy } from "@/classes/Policy";
import { RestEndpoint } from "@/classes/RestEndpoint";
import { Scalar } from "@/classes/Scalar";
import { Seed } from "@/classes/Seed";
import { Server } from "@/classes/Server";
import { Struct } from "@/classes/Struct";
import { Trigger } from "@/classes/Trigger";
import { fixSequences } from "@/lib/prisma/fixSequences";
import generatePrismaSchema from "@/lib/prisma/generatePrismaSchema";
import initDefaultPrismaSchema from "@/lib/prisma/initDefaultPrismaSchema";
import registerPrismaMiddleware from "@/lib/prisma/registerPrismaMiddleware";
import { childProcesses } from "@/lib/utils/executeCommand";
import addAsyncExitHook from "@/lib/utils/process";
import transpile from "@/lib/utils/transpiler";
import { generateViewsMigrationFile } from "@/lib/utils/viewDefinitions";
import { PrismaClient } from "@prisma/client";

/**
 * Context passed to every GraphQL and Apicult resolver
 *
 * @export
 * @interface Context
 */
export interface Context {
  db: PrismaClient;
  unsafeNonTransactionalDb: PrismaClient;
  environment: string;
  req?: any;
  session?: any;
  jwt?: ApicultAuthenticatedUser;
  [x: string]: any;
}

export interface PackageJsonContent {
  name: string;
  description?: string;
  version: string;
  [x: string]: any;
}
/**
 * Configuration options for the Apicult App constructor
 *
 * @export
 * @interface ApicultParameters
 */
export interface ApicultParameters {
  port: number;
  seed: boolean;
  fixSequences: boolean;
  jwtSecret: string;
  sslKey?: string;
  sslCert?: string;
  depthLimit: number;
  srcDir: string;
  distDir: string;
  schemaDir: string;
  uploadsDir: string;
  migrationsDir: string;
  cacheDir: string;
  logsDir: string;
  tsConfig: string;
  environment: string;
  logLevel?: LogLevel;
  graphqlEndpoint: string;
  prismaTransactionTimeout: number;
  prismaTransactionMaxWait: number;
  nodeBin?: string;
  prismaEnginesMirror?: string;
  prismaEnginesMirrorPort?: number;
  maxOldSpaceSize?: number;
  corsAllowedOrigins?: string[];
  allowExternalErrors?: boolean;
  postgresqlExtensions?: string[];
}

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

export const DEFAULT_APICULT_PARAMETERS: ApicultParameters & {
  createOnly: boolean;
} = {
  environment: "development",
  seed: false,
  port: 2000,
  jwtSecret: "apicult",
  fixSequences: false,
  schemaDir: "node_modules/.apicult/schemas",
  distDir: "node_modules/.apicult/dist",
  cacheDir: "node_modules/.apicult/cache",
  srcDir: "src",
  uploadsDir: "uploads",
  migrationsDir: "migrations",
  logsDir: "log",
  tsConfig: "tsconfig.json",
  depthLimit: 10,
  createOnly: false,
  graphqlEndpoint: "graphql",
  prismaTransactionTimeout: 60,
  prismaTransactionMaxWait: 20,
  prismaEnginesMirror: undefined,
  prismaEnginesMirrorPort: 2001,
  nodeBin: undefined,
  maxOldSpaceSize: 0,
  corsAllowedOrigins: undefined,
  allowExternalErrors: false,
  postgresqlExtensions: [],
};

/**
 * Class for the global Apicult App
 * Starts an Express server on `port` with an Apollo Server
 * Also generates a Prisma schema
 *
 * @export
 * @class Apicult
 */
export class Apicult {
  server: Server;
  context: Context;
  port: number;
  environment: string;
  depthLimit: number;
  isProduction: boolean;
  maxOldSpaceSize: number;
  corsAllowedOrigins?: string[];

  graphqlEndpoint: string;

  hasErrors = false;

  // Checks if seed files might be executed
  seed = false;
  fixSequences = false;

  // Folder and file paths
  srcDir: string;
  distDir: string;
  schemaDir: string;
  uploadsDir: string;
  migrationsDir: string;
  viewDefinitionsFile: string;
  logsDir: string;
  apicultDir: string;
  cacheDir: string;
  tsConfig: string;
  nodeModulesDir: string;
  apicultNodeModulesDir: string;
  publicDir: string;
  hashFile: string;
  graphqlSchemaFile: string;
  prismaSchemaFile: string;
  nodeBin: string;
  prismaEnginesMirror: string;
  prismaEnginesMirrorPort: number;

  packageJsonFile: string;
  packageJsonContent: PackageJsonContent;

  // Loaded classes from Apicult and client
  models: Model<any>[];
  controllers: Controller<any, any>[];
  scalars: Scalar[];
  policies: Policy[];
  seeds: Seed[];
  restEndpoints: RestEndpoint<any, any>[];
  blueprintResolvers: any[];
  structs: Struct[];
  cronJobs: Cron[];
  triggers: Trigger;

  // PostgreSQL
  postgresqlExtensions: string[];

  // Certs
  https = false;
  sslCert: string;
  sslKey: string;

  // Global JWT secret
  static jwtSecret: string;

  prismaTransactionTimeout: number;
  prismaTransactionMaxWait: number;

  allowExternalErrors: boolean;

  // // Log
  // static log: Log;

  /**
   * @name constructor
   *
   * Initializes a new Apicult instance
   */
  constructor(params?: ApicultParameters) {
    this.setCleanupHandlers();

    this.port = params.port;
    this.environment = params.environment;
    this.isProduction = this.environment === "production";
    process.env.NODE_ENV = this.environment;
    this.corsAllowedOrigins = params.corsAllowedOrigins;

    this.maxOldSpaceSize = params.maxOldSpaceSize;
    this.graphqlEndpoint = params.graphqlEndpoint;

    this.seed = params.seed;
    this.fixSequences = params.fixSequences;
    this.depthLimit = params.depthLimit;
    this.tsConfig = resolve(params.tsConfig);

    Apicult.jwtSecret = params.jwtSecret;

    if (params.sslCert) {
      this.sslCert = resolve(params.sslCert);
    }

    if (params.sslKey) {
      this.sslKey = resolve(params.sslKey);
    }

    this.https = Boolean(this.sslCert) && Boolean(this.sslKey);

    this.srcDir = resolve(params.srcDir);
    this.schemaDir = resolve(params.schemaDir);
    this.distDir = resolve(params.distDir);
    this.cacheDir = resolve(params.cacheDir);
    this.uploadsDir = resolve(params.uploadsDir);
    this.migrationsDir = resolve(params.migrationsDir);
    this.logsDir = resolve(params.logsDir);
    this.publicDir = resolve(__dirname, "../public");
    this.hashFile = resolve(dirname(this.distDir), "md5");

    this.graphqlSchemaFile = resolve(this.schemaDir, "schema.graphql");
    this.prismaSchemaFile = resolve(this.schemaDir, "schema.prisma");
    this.viewDefinitionsFile = resolve(this.schemaDir, "views.sql");
    this.packageJsonFile = resolve("package.json");

    this.apicultDir = resolve(__dirname, "../");
    this.nodeModulesDir = resolve("node_modules");
    this.apicultNodeModulesDir = resolve(__dirname, "../../node_modules");

    this.prismaTransactionTimeout = params.prismaTransactionTimeout * 1000;
    this.prismaTransactionMaxWait = params.prismaTransactionMaxWait * 1000;

    this.prismaEnginesMirrorPort = params?.prismaEnginesMirrorPort;
    this.prismaEnginesMirror = params?.prismaEnginesMirror;

    this.postgresqlExtensions = params?.postgresqlExtensions || [];

    this.allowExternalErrors =
      params?.allowExternalErrors ?? !this.isProduction;

    log = Log.init(this, params.logLevel);

    log.trace("Apicult started with parameters:");

    Object.keys(params).forEach((key) => {
      log.trace(`\t${key} ${chalk.dim(`-> ${params[key]}`)}`);
    });

    this.nodeBin = params?.nodeBin ? resolve(params.nodeBin) : "node";

    if (params?.nodeBin && !existsSync(this.nodeBin)) {
      log.panic(`Node binary does not exist on ${this.nodeBin}`);
      process.exit(1);
    }

    this.server = new Server({ apicult: this });
  }

  /**
   * File reading must happen AFTER transpilation
   * Otherwise, it gets the version from last run
   * Transpilation cannot be called in constructor,
   * as it is asynchronous
   */
  async initialize() {
    log.debug("Initializing app...");
    // Read package.json
    this.loadPackageJson();

    /**
     * Ensure a Prisma schema exists
     * Only creates the schema if none exists
     */
    initDefaultPrismaSchema(this);

    // Transpile user code
    await transpile(this);

    // Create missing directories
    this.initDirectories();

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
    this.restEndpoints = [
      ...Model.getRestEndpoints(this),
      ...RestEndpoint.getRestEndpoints(this),
    ];
    this.cronJobs = Cron.getCronJobs(this);
    this.triggers = Trigger.getTrigger(this);

    process.on("uncaughtException", this.triggers.onUncaughtException);
    process.on("unhandledRejection", this.triggers.onUnhandledRejection);

    await generatePrismaSchema(this);

    generateViewsMigrationFile(this);
  }

  initDirectories() {
    log.trace("Initialized Apicult directories:");

    const dirs = {
      Logs: this.logsDir,
      Sources: this.srcDir,
      Schemas: this.schemaDir,
      Cache: this.cacheDir,
      Dist: this.distDir,
      Uploads: this.uploadsDir,
      Migrations: this.migrationsDir,
    };

    for (const [name, dirPath] of Object.entries(dirs)) {
      if (existsSync(dirPath)) {
        log.trace(`\t${name} ${chalk.dim(`(exists) -> ${dirPath}`)}`);
        continue;
      }

      mkdirSync(dirPath, { recursive: true });
      log.trace(`${name} ${chalk.dim(`(created) -> ${dirPath}`)}`);
    }
  }

  loadPackageJson() {
    try {
      this.packageJsonContent = require(this.packageJsonFile);

      if (!this.packageJsonContent.description) {
        this.packageJsonContent.description = this.packageJsonContent.name;
      }
    } catch {
      log.panic(`Cannot read file ${this.packageJsonFile}`);
      process.exit(1);
    }
  }

  /**
   * Starts all the good stuff!
   *
   * @return {*}  {Promise<void>}
   * @memberof Apicult
   * @async
   */
  async start(): Promise<void> {
    // Checks for errors in any definition
    // If there is at least one error, app is stopped
    if (this.getErrors()) {
      return;
    }

    this.initializeContext();

    // Register Prisma middleware for soft deletes and returning records
    registerPrismaMiddleware(this);

    log.debug("Executing `onBeforeStart` trigger...");
    await this.triggers.onBeforeStart(this.context);

    // Starts the actual HTTP(s) server
    log.debug("Starting servers...");
    try {
      await this.server.start().catch((e) => {
        throw e;
      });

      await fixSequences(this).catch((e) => {
        throw e;
      });

      await Seed.seedData(this).catch((e) => {
        throw e;
      });

      await fixSequences(this, this.seed).catch((e) => {
        throw e;
      });

      Cron.startJobs(this);

      await this.triggers.onStart(this.context).catch((e) => {
        throw e;
      });

      this.server.printWelcomeMessage();
    } catch (e) {
      log.panic(e);
      process.exit(0);
    }
  }

  initializeContext() {
    if (this.context) {
      return;
    }

    const prismaClient = new PrismaClient();

    this.context = {
      db: prismaClient,
      unsafeNonTransactionalDb: prismaClient,
      environment: this.environment,
    };
  }

  getErrors(silent = false) {
    const modelErrors = Model.getErrors(this.models, silent);

    this.hasErrors = modelErrors;

    return this.hasErrors;
  }

  async startPrismaMirrorServer() {
    await this.server.startPrismaMirrorServer(this);
  }

  async stopPrismaMirrorServer() {
    await this.server.stopPrismaMirrorServer();
  }

  async setCleanupHandlers() {
    let onBeforeExitCalled = false;

    const onBeforeExitFn = async () => {
      if (onBeforeExitCalled) {
        return;
      }

      onBeforeExitCalled = true;

      if (this.triggers) {
        log.debug("Executing `onStop` trigger...");
        await this.triggers.onStop(this.context);
      }

      // Explicitly close PrismaClient when process exits
      // https://www.prisma.io/docs/concepts/components/prisma-client/working-with-prismaclient/connection-management
      if (this.context?.db) {
        this.context.db.$disconnect();
        log.debug("🔌 Database client disconnected");
      }

      const childProcessesList = Object.values(childProcesses);

      if (childProcessesList.length === 0) {
        log.debug(`🌼 There are no child processes to kill`);
      }

      for await (const child of childProcessesList) {
        const success = child.process.kill();

        if (success) {
          log.debug(
            `🔪 Successfully killed child process \`${child.name}\` with PID #${process.pid}`
          );
        } else {
          log.error(
            `❌ Could not kill child process \`${child.name}\` with PID ${process.pid}`
          );
        }
      }

      log.info("👋 Thanks for using Apicult. Bye!");

      process.kill(process.pid);
    };

    addAsyncExitHook((err, callback) => {
      onBeforeExitFn().finally(callback);
    });
  }
}

export let log = new Log();
