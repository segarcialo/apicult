import { CronJob } from "cron";
import cronstrue from "cronstrue";
import { each, filter, isEmpty } from "lodash";

import getFilesOfType from "@/lib/utils/getFilesOfType";

import { Context, Persimon } from "./Persimon";

export interface CronParams {
  name: string;
  description?: string;
  schedule: string;
  timeout?: number;
  timezone?: string;
  runOnInit?: boolean;
  resolve(context: Context): Promise<void>;
  disabled?: boolean;
}

export class Cron {
  name: string;
  description?: string;
  schedule: string;
  timeout?: number;
  timezone?: string;
  cronJob: CronJob;
  blocked = false;
  disabled = false;

  // onTick -- overridden
  async resolve(context: Context): Promise<void> {
    return;
  }

  constructor(params: CronParams) {
    this.name = params.name;
    this.description = params.description;
    this.schedule = params.schedule;
    this.timeout = params.timeout;
    this.timezone = params.timezone;
    this.disabled = Boolean(params.disabled);

    this.resolve = params.resolve;
  }

  hydrate(persimon: Persimon) {
    if (this.disabled) {
      return;
    }

    this.cronJob = new CronJob(
      this.schedule,
      async () => {
        if (this.blocked) {
          Persimon.log.debug(
            `🔴 Cronjob ${this.name} did not start because a previous execution is still running`
          );
          return;
        }

        if (persimon.verbose || persimon.debug) {
          Persimon.log.debug(`🔵 Cronjob ${this.name} starting now...`);
        }

        this.blocked = true;

        this.resolve(persimon.context).then(() => {
          this.blocked = false;

          if (persimon.verbose || persimon.debug) {
            Persimon.log.debug(`🟢 Cronjob ${this.name} ended`);
          }
        });
      },
      null,
      false,
      this.timezone,
      persimon.context
    );
  }

  static getCronJobs(persimon: Persimon) {
    const cronJobs = getFilesOfType<Cron>([persimon.distDir], ["cron"]);

    each(cronJobs, (cronJob) => {
      cronJob.hydrate(persimon);
    });

    return cronJobs;
  }

  static startJobs(persimon: Persimon) {
    const enabledCronJobs = filter(persimon.cronJobs, (c) => !c.disabled);

    if (isEmpty(enabledCronJobs)) {
      Persimon.log.info();
      Persimon.log.info(`🕑 No cron jobs detected`);
      return;
    }

    Persimon.log.info();
    Persimon.log.info(`🕑 ${persimon.cronJobs.length} cron jobs detected:`);

    each(enabledCronJobs, (c) => {
      c.cronJob.start();

      const translation = cronstrue.toString(c.schedule, {
        use24HourTimeFormat: true,
        verbose: true,
      });

      Persimon.log.info(`\t${c.name} — ${translation}`);
    });
  }
}
