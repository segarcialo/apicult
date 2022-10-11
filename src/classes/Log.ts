import { each, isEmpty, map } from "lodash";

import getFilesOfType from "@/lib/utils/getFilesOfType";

import { LogTransport, LogTransportParams } from "./LogTransport";
import { DEFAULT_PERSIMON_PARAMETERS, log, Persimon } from "./Persimon";

export type LogLevel = keyof typeof LogLevelSeverity;

export enum LogLevelSeverity {
  debug = 1,
  verbose = 2,
  info = 3,
  warn = 4,
  error = 5,
}

export type LogFormat = "json" | "plain";

export type LogColorMode = "line" | "level" | false;

export interface LogParams {
  level?: LogLevel;
  transports?: LogTransportParams[];
  colors?: LogColorMode;
  format?: LogFormat;
  separator?: string;
  intlLocale?: string;
}

const defaultTransport = {
  level: "verbose",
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
          DEFAULT_PERSIMON_PARAMETERS.logsDir
        ),
      ];
    }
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

  static getLog(persimon: Persimon) {
    const logs = [
      // Check for 'log.config.ts',
      ...getFilesOfType<Log>([persimon.distDir], ["config"], "log"),
    ];

    if (logs.length === 0) {
      return new Log(undefined, persimon);
    }

    if (logs.length > 1) {
      log.error(":warning: More than one `log.config.(js|ts)` files detected!");
      log.error(
        "Log behaviour might be inconsistent. Please, make sure there is only one single `log.config.ts` file."
      );
    }

    return logs[0];
  }
}
