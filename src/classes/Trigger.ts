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
  params: TriggerParams;

  prismaTransactionMaxWait: number;
  prismaTransactionTimeout: number;

  constructor(params: TriggerParams) {
    this.params = params;
  }

  hydrate(apicult: Apicult) {
    this.prismaTransactionMaxWait = apicult.prismaTransactionMaxWait;
    this.prismaTransactionTimeout = apicult.prismaTransactionTimeout;
  }

  async onBeforeStart(context: Context) {
    if (this.params.onBeforeStart) {
      await context.db
        .$transaction(
          async (trx) => {
            const transactionContext = {
              ...context,
              db: trx,
            };

            await this.params.onBeforeStart(transactionContext as any);
          },
          {
            maxWait: this.prismaTransactionMaxWait,
            timeout: this.prismaTransactionTimeout,
          }
        )
        .catch((e) => {
          throw e;
        });
    }
  }

  async onStart(context: Context) {
    if (this.params.onStart) {
      log.debug("Executing `onStart` trigger...");

      await context.db
        .$transaction(
          async (trx) => {
            const transactionContext = {
              ...context,
              db: trx,
            };

            await this.params.onStart(transactionContext as any);
          },
          {
            maxWait: this.prismaTransactionMaxWait,
            timeout: this.prismaTransactionTimeout,
          }
        )
        .catch((e) => {
          throw e;
        });
    }
  }

  async onStop(context: Context) {
    if (this.params.onStop) {
      await context.db
        .$transaction(
          async (trx) => {
            const transactionContext = {
              ...context,
              db: trx,
            };

            await this.params.onStop(transactionContext as any);
          },
          {
            maxWait: this.prismaTransactionMaxWait,
            timeout: this.prismaTransactionTimeout,
          }
        )
        .catch((e) => {
          throw e;
        });
    }
  }

  async onUnhandledRejection(event: any, context: Context): Promise<any> {
    if (this.params.onUnhandledRejection) {
      return await context.db
        .$transaction(
          async (trx) => {
            const transactionContext = {
              ...context,
              db: trx,
            };

            await this.params.onUnhandledRejection(
              event,
              transactionContext as any
            );
          },
          {
            maxWait: this.prismaTransactionMaxWait,
            timeout: this.prismaTransactionTimeout,
          }
        )
        .catch((e) => {
          throw e;
        });
    } else {
      throw event;
    }
  }

  async onUncaughtException(event: any, context: Context): Promise<any> {
    if (this.params.onUncaughtException) {
      return await context.db
        .$transaction(
          async (trx) => {
            const transactionContext = {
              ...context,
              db: trx,
            };

            await this.params.onUncaughtException(
              event,
              transactionContext as any
            );
          },
          {
            maxWait: this.prismaTransactionMaxWait,
            timeout: this.prismaTransactionTimeout,
          }
        )
        .catch((e) => {
          throw e;
        });
    } else {
      throw event;
    }
  }

  static getTrigger(apicult: Apicult) {
    const triggers = [
      ...getFilesOfType<Trigger>({
        dirs: [apicult.distDir],
        types: ["config"],
        filenames: ["trigger", "triggers"],
        serializeName() {
          return `Triggers`;
        },
      }),
    ];

    if (triggers.length === 0) {
      const trigger = new Trigger({});
      trigger.hydrate(apicult);
      return trigger;
    }

    if (triggers.length > 1) {
      log.warn(
        "⚠️  More than one `(trigger|triggers).config.(js|ts)` files detected!"
      );
      log.warn(
        "Trigger behaviour might be inconsistent. Please, make sure there is only one single `(trigger|triggers).config.(js|ts)` file."
      );
    }

    triggers[0].hydrate(apicult);

    return triggers[0];
  }
}
