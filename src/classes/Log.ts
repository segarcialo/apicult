import { Apicult, DEFAULT_APICULT_PARAMETERS } from "@/classes/Apicult";
import { LogTransport, LogTransportParams } from "@/classes/LogTransport";
import getFilesOfType from "@/lib/utils/getFilesOfType";
import { isEmpty } from "@/lib/utils/lodash";

export type LogLevel = keyof typeof LogLevelSeverity;

export const LOG_LEVELS: LogLevel[] = [
  "trace",
  "debug",
  "verbose",
  "info",
  "warn",
  "error",
  "panic",
  "silent",
];

export enum LogLevelSeverity {
  silent = 0,
  panic = 1,
  error = 2,
  warn = 3,
  info = 4,
  verbose = 5,
  debug = 6,
  trace = 7,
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
  lineBreak?: string;
}

const defaultTransport = {
  level: "info",
  colors: "line",
  format: "plain",
  separator: ":",
  type: "console",
  intlLocale: "en-EN",
  // Auto-detect platform to set default linebreak
  lineBreak: process.platform === "win32" ? "\r\n" : "\n",
} as LogTransportParams;

export class Log {
  private logTransports: LogTransport[] = [];

  constructor(params: LogParams = {}, apicult?: Apicult) {
    this.logTransports = (params.transports || []).map((transport) => {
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
          lineBreak: params.lineBreak || defaultTransport.lineBreak,
        },
        apicult?.logsDir || DEFAULT_APICULT_PARAMETERS.logsDir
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
          apicult?.logsDir || DEFAULT_APICULT_PARAMETERS.logsDir
        ),
      ];
    }
  }

  trace(payload?: any) {
    this.logTransports.forEach((transport) =>
      transport.write(payload, "trace")
    );
  }

  debug(payload?: any) {
    this.logTransports.forEach((transport) =>
      transport.write(payload, "debug")
    );
  }

  verbose(payload?: any) {
    this.logTransports.forEach((transport) =>
      transport.write(payload, "verbose")
    );
  }

  info(payload?: any) {
    this.logTransports.forEach((transport) => transport.write(payload, "info"));
  }

  warn(payload?: any) {
    this.logTransports.forEach((transport) => transport.write(payload, "warn"));
  }

  error(payload?: any) {
    this.logTransports.forEach((transport) =>
      transport.write(payload, "error")
    );
  }

  panic(payload?: any) {
    this.logTransports.forEach((transport) =>
      transport.write(payload, "panic")
    );
  }

  static init(apicult: Apicult, defaultLevel: LogLevel) {
    const logs = [
      // Check for 'log.config.ts'
      ...getFilesOfType<Log>({
        dirs: [apicult.distDir],
        types: ["config"],
        filenames: ["log"],
        serializeName() {
          return `Log`;
        },
      }),
    ];

    if (logs.length === 0) {
      return new Log({ level: defaultLevel }, apicult);
    }

    const [logInstance] = logs;

    if (defaultLevel) {
      logInstance.logTransports.forEach((transport) => {
        transport.level = defaultLevel;
      });
    }

    if (logs.length > 1) {
      logInstance.warn(
        "⚠️  More than one `(log|logs).config.(js|ts)` files detected!"
      );
      logInstance.warn(
        "Log behaviour might be inconsistent. Make sure there is only one single `(log|logs).config.(js|ts)` file."
      );
    }

    const stringLineBreak = process.platform === "win32" ? "\\r\\n" : "\\n";

    logInstance.debug(
      `Default linebreak for logs set to \`${stringLineBreak}\` as detected platform is \`${process.platform}\``
    );

    return logInstance;
  }
}
