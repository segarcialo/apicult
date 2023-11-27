import chalk, { Chalk } from "chalk";
import { mkdirSync } from "fs-extra";
import { appendFileSync, existsSync } from "node:fs";
import { dirname, resolve } from "node:path";

import {
  LogColorMode,
  LogFormat,
  LogLevel,
  LogLevelSeverity,
} from "@/classes/Log";
import { stringify } from "@/lib/utils/stringify";

export type LogTransportType = "console" | "file";

export type LogFilenameFn = (options: LogOptions) => string;

export enum LogLevelConsoleMethod {
  trace = "debug",
  debug = "debug",
  verbose = "info",
  info = "info",
  warn = "warn",
  error = "error",
  panic = "error",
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
  lineBreak?: string;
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
  panic: chalk.bgMagenta,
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
  lineBreak: string;

  constructor(params: LogTransportParams, dir: string) {
    this.params = params;

    this.dir = dir;
    this.colors = params.colors;
    this.format = params.format;
    this.separator = params.separator.trim();
    this.type = params.type;
    this.intlLocale = params.intlLocale;
    this.level = params.level;
    this.lineBreak = params.lineBreak;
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

    const safePayload = stringify(payload);

    // Show date + level in every line of the payload
    // Otherwise, there will be lines without it and would look weird

    const prefix = chalk.dim(
      [coloredDate, this.separator, coloredLevel, this.separator].join(" ")
    );

    let text = (safePayload || "")
      .split("\n")
      .map((row) => {
        return [prefix, row].join(" ");
      })
      .join(this.lineBreak);

    if (this.type === "file") {
      text = `${text}${this.lineBreak}`;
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
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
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
