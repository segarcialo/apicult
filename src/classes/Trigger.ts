import getFilesOfType from "@/lib/utils/getFilesOfType";

import { Context, log, Persimon } from "./Persimon";

export type TriggerResolveFn = (context: Context) => Promise<void>;

export interface TriggerParams {
  onBeforeStart?: TriggerResolveFn;
  onStart?: TriggerResolveFn;
  onStop?: TriggerResolveFn;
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

  static getTrigger(persimon: Persimon) {
    const triggers = [
      ...getFilesOfType<Trigger>(
        [persimon.distDir],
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
