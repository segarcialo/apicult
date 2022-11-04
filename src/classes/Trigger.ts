import getFilesOfType from "@/lib/utils/getFilesOfType";

import { Apicult, Context, log } from "./Apicult";

export type TriggerResolveFn = (context: Context) => Promise<void>;
export type TriggerResolveFnWithEvent = (
  event: any,
  context: Context
) => Promise<any>;

export interface TriggerParams {
  onBeforeStart?: TriggerResolveFn;
  onStart?: TriggerResolveFn;
  onStop?: TriggerResolveFn;
  onUnhandledRejection?: TriggerResolveFnWithEvent;
  onUncaughtException?: TriggerResolveFnWithEvent;
}

export class Trigger {
  constructor(params: TriggerParams) {
    if (params.onBeforeStart) {
      if (params.onBeforeStart) {
        this.onBeforeStart = params.onBeforeStart;
      }

      if (params.onStart) {
        this.onStart = params.onStart;
      }

      if (params.onStop) {
        this.onStop = params.onStop;
      }

      if (params.onUnhandledRejection) {
        this.onUnhandledRejection = params.onUnhandledRejection;
      }

      if (params.onUncaughtException) {
        this.onUncaughtException = params.onUncaughtException;
      }
    }
  }

  async onBeforeStart(context: Context) {
    return;
  }

  async onStart(context: Context) {
    return;
  }

  async onStop(context: Context) {
    return;
  }

  async onUnhandledRejection(event: any, context: Context): Promise<any> {
    log.error("ON UNHANDLED");
    log.error(event);

    throw event;
  }

  async onUncaughtException(event: any, context: Context): Promise<any> {
    log.error(event);
    return undefined;
  }

  static getTrigger(apicult: Apicult) {
    const triggers = [
      ...getFilesOfType<Trigger>(
        [apicult.distDir],
        ["config"],
        ["trigger", "triggers"]
      ),
    ];

    if (triggers.length === 0) {
      return new Trigger({});
    }

    if (triggers.length > 1) {
      log.warn(
        "⚠️  More than one `(trigger|triggers).config.(js|ts)` files detected!"
      );
      log.warn(
        "Trigger behaviour might be inconsistent. Please, make sure there is only one single `(trigger|triggers).config.(js|ts)` file."
      );
    }

    return triggers[0];
  }
}
