import chalk, { Chalk } from "chalk";
import { appendFileSync, existsSync } from "fs";
import { mkdirSync } from "fs-extra";
import { has, isArray, isObject, map, trim } from "lodash";
import { dirname, resolve } from "path";

import { stringify } from "@/lib/utils/object";

import { ApicultError } from "./ApicultError";
import { LogColorMode, LogFormat, LogLevel, LogLevelSeverity } from "./Log";

export type LogTransportType = "console" | "file";

export type LogFilenameFn = (options: LogOptions) => string;

export enum LogLevelConsoleMethod {
  trace = "debug",
  debug = "debug",
  verbose = "info",
  info = "info",
  warn = "warn",
  error = "error",
  silent = "error", // Needed for type checking but never used
}

export interface LogTransportParams {
  type?: LogTransportType;
  level?: LogLevel;
  colors?: LogColorMode;
  filename?: string | LogFilenameFn;
  transform?(payload: any, options: LogOptions): string;
  transformDate?(date: Date): string;
  transformLevel?(level: LogLevel): string;
  format?: LogFormat;
  separator?: string;
  intlLocale?: string;
}

export interface LogOptions {
  level: LogLevel;
  format: LogFormat;
  type: LogTransportType;
}

const chalkFn: Record<LogLevel, Chalk> = {
  trace: chalk.grey,
  debug: chalk.grey,
  verbose: chalk.green,
  info: chalk.cyan,
  warn: chalk.yellow,
  error: chalk.magenta,
  silent: chalk.black,
};

export class LogTransport {
  level: LogLevel;
  colors: LogColorMode;
  format: LogFormat;
  separator: string;
  params: LogTransportParams;
  type: LogTransportType;
  dir: string;
  intlLocale: string;

  constructor(params: LogTransportParams, dir: string) {
    this.params = params;

    this.dir = dir;
    this.colors = params.colors;
    this.format = params.format;
    this.separator = trim(params.separator);
    this.type = params.type;
    this.intlLocale = params.intlLocale;
    this.level = params.level;
  }

  getFilePath(options: LogOptions) {
    if (typeof this.params.filename === "function") {
      return resolve(this.dir, this.params.filename(options));
    }

    if (typeof this.params.filename === "string") {
      return resolve(this.dir, this.params.filename);
    }

    return resolve(this.dir, "log");
  }

  transform(payload: any, options: LogOptions) {
    if (typeof this.params.transform === "function") {
      return this.params.transform(payload, options);
    }

    const date = this.transformDate(new Date());

    const coloredDate = this.colors === "level" ? chalk.grey(date) : date;

    if (options.format === "json") {
      return stringify({
        date,
        level: options.level,
        payload,
      });
    }

    const level = this.transformLevel(options.level);

    const coloredLevel =
      this.colors === "level" ? chalkFn[options.level](level) : level;

    /**
     * Some objects might be stringified as [object Object],
     * while others (generally class instances) might be just a string.
     * There is a special edge-case with GraphQL Errors
     */

    // if (payload instanceof ApicultError) {
    //   payload = payload.graphQLError;
    // }

    // const isGraphQLError =
    //   payload instanceof Error && has(payload, "extensions");

    // if (isGraphQLError) {
    //   const stacktrace =
    //     payload.stack ||
    //     payload.extensions?.stacktrace ||
    //     payload.extensions?.exception?.stacktrace;

    //   if (stacktrace) {
    //     safePayload = isArray(stacktrace) ? stacktrace.join("\n") : stacktrace;
    //   } else {
    //     safePayload = payload.toString();
    //   }
    // } else {
    //   safePayload = stringify(payload);
    // }

    const safePayload = stringify(payload);

    // Show date + level in every line of the payload
    // Otherwise, there will be lines without it and would look weird

    const prefix = [
      coloredDate,
      this.separator,
      coloredLevel,
      this.separator,
    ].join(" ");

    let text = map((safePayload || "").split("\n"), (row) => {
      return [prefix, row].join(" ");
    }).join("\n");

    if (this.type === "file") {
      text = `${text}\n`;
    }

    if (this.colors == "line") {
      return chalkFn[options.level](text);
    }

    return text;
  }

  transformDate(date: Date) {
    if (typeof this.params.transformDate === "function") {
      return this.params.transformDate(date);
    }

    return Intl.DateTimeFormat(this.intlLocale, {
      year: "numeric",
      month: "numeric",
      day: "numeric",
      hour: "numeric",
      minute: "numeric",
      second: "numeric",
      fractionalSecondDigits: 3,
      hourCycle: "h24",
    } as Intl.DateTimeFormatOptions & { fractionalSecondDigits: number })
      .format(date)
      .replace(",", "")
      .replace(",", ".");
  }

  transformLevel(level: LogLevel) {
    if (typeof this.params.transformLevel === "function") {
      return this.params.transformLevel(level);
    }

    return level;
  }

  write(payload: any, level: LogLevel) {
    const maxSeverity = LogLevelSeverity[this.level];
    const currentSeverity = LogLevelSeverity[level];

    if (currentSeverity > maxSeverity) {
      return;
    }

    const options: LogOptions = {
      format: this.format,
      type: this.type,
      level,
    };

    const transformedText = this.transform(payload, options);

    if (this.type === "console") {
      console[LogLevelConsoleMethod[level]](transformedText);
      return;
    }

    const file = this.getFilePath(options);

    if (!existsSync(dirname(file))) {
      mkdirSync(dirname(file), { recursive: true });
    }

    appendFileSync(file, transformedText);
  }
}
