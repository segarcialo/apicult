import { each, isEmpty, map } from "lodash";

import getFilesOfType from "@/lib/utils/getFilesOfType";

import { LogTransport, LogTransportParams } from "./LogTransport";
import { DEFAULT_PERSIMON_PARAMETERS, Persimon } from "./Persimon";

export type LogLevel = keyof typeof LogLevelSeverity;

export const LOG_LEVELS: LogLevel[] = [
  "trace",
  "debug",
  "verbose",
  "info",
  "warn",
  "error",
  "silent",
];

export enum LogLevelSeverity {
  silent = 0,
  error = 1,
  warn = 2,
  info = 3,
  verbose = 4,
  debug = 5,
  trace = 6,
}

export type LogFormat = "json" | "plain";

export type LogColorMode = "line" | "level" | false;

export interface LogParams {
  level?: LogLevel | LogLevel[];
  transports?: LogTransportParams[];
  colors?: LogColorMode;
  format?: LogFormat;
  separator?: string;
  intlLocale?: string;
}

const defaultTransport = {
  level: DEFAULT_PERSIMON_PARAMETERS.logLevel,
  colors: "line",
  format: "plain",
  separator: ":",
  type: "console",
  intlLocale: "en-EN",
} as LogTransportParams;

export class Log {
  private logTransports: LogTransport[] = [];

  constructor(params: LogParams = {}, persimon?: Persimon) {
    this.logTransports = map(params.transports || [], (transport) => {
      const type = transport.type || defaultTransport.type;

      return new LogTransport(
        {
          ...transport,
          colors:
            type === "file"
              ? false
              : transport.colors ?? params.colors ?? defaultTransport.colors,
          format: transport.format ?? params.format ?? defaultTransport.format,
          level: transport.level || params.level || defaultTransport.level,
          separator:
            transport.separator ||
            params.separator ||
            defaultTransport.separator,
          type: transport.type || defaultTransport.type,
          intlLocale:
            transport.intlLocale ||
            params.intlLocale ||
            defaultTransport.intlLocale,
        },
        persimon?.logsDir || DEFAULT_PERSIMON_PARAMETERS.logsDir
      );
    });

    if (isEmpty(this.logTransports)) {
      this.logTransports = [
        new LogTransport(
          {
            colors: params.colors ?? defaultTransport.colors,
            format: params.format ?? defaultTransport.format,
            level: params.level || defaultTransport.level,
            separator: params.separator || defaultTransport.separator,
            type: defaultTransport.type,
            intlLocale: params.intlLocale || defaultTransport.intlLocale,
          },
          persimon?.logsDir || DEFAULT_PERSIMON_PARAMETERS.logsDir
        ),
      ];
    }
  }

  trace(payload?: any) {
    each(this.logTransports, (transport) => transport.write(payload, "trace"));
  }

  debug(payload?: any) {
    each(this.logTransports, (transport) => transport.write(payload, "debug"));
  }

  verbose(payload?: any) {
    each(this.logTransports, (transport) =>
      transport.write(payload, "verbose")
    );
  }

  info(payload?: any) {
    each(this.logTransports, (transport) => transport.write(payload, "info"));
  }

  warn(payload?: any) {
    each(this.logTransports, (transport) => transport.write(payload, "warn"));
  }

  error(payload?: any) {
    each(this.logTransports, (transport) => transport.write(payload, "error"));
  }

  static init(persimon: Persimon, defaultLevel: LogLevel) {
    const logs = [
      // Check for 'log.config.ts'
      ...getFilesOfType<Log>([persimon.distDir], ["config"], "log"),
    ];

    if (logs.length === 0) {
      return new Log({ level: defaultLevel }, persimon);
    }

    if (logs.length > 1) {
      console.error(
        ":warning: More than one `log.config.(js|ts)` files detected!"
      );
      console.error(
        "Log behaviour might be inconsistent. Please, make sure there is only one single `log.config.ts` file."
      );
    }

    const [logInstance] = logs;

    if (defaultLevel) {
      each(logInstance.logTransports, (transport) => {
        transport.setLevel(defaultLevel);
      });
    }

    return logInstance;
  }
}
