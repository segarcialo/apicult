import chalk from "chalk";
import { appendFileSync, existsSync } from "fs";
import { mkdirSync } from "fs-extra";
import { includes, indexOf, isArray } from "lodash";
import { dirname, resolve } from "path";

import { LOG_LEVELS, LogColorMode, LogFormat, LogLevel } from "./Log";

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

export enum LogLevelColors {
  trace = "gray",
  debug = "gray",
  verbose = "green",
  info = "cyan",
  warn = "yellow",
  error = "magenta",
  silent = "magenta", // Needed for type checking but never used
}

export interface LogTransportParams {
  type?: LogTransportType;
  level?: LogLevel | LogLevel[];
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

export class LogTransport {
  level: LogLevel[];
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
    this.separator = params.separator;
    this.type = params.type;
    this.intlLocale = params.intlLocale;

    this.setLevel(params.level);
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
      return JSON.stringify({
        date,
        level: options.level,
        payload,
      });
    }

    const level = this.transformLevel(options.level);

    const coloredLevel =
      this.colors === "level"
        ? chalk[LogLevelColors[options.level]](level)
        : level;

    const safePayload =
      typeof payload === "object" ? JSON.stringify(payload) : payload;

    let text = [coloredDate, coloredLevel, safePayload].join(
      ` ${this.separator} `
    );

    if (this.type === "file") {
      text = `${text}\n`;
    }

    if (this.colors == "line") {
      return chalk[LogLevelColors[options.level]](text);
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
    if (!includes(this.level, level)) {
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

  setLevel(level: LogLevel | LogLevel[]) {
    // If level is a string, get all levels from this level up
    // If levels are specified, get only specific levels
    this.level = isArray(level)
      ? level
      : LOG_LEVELS.slice(indexOf(LOG_LEVELS, level));
  }
}
