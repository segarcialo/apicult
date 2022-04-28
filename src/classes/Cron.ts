import { CronJob } from "cron";
import cronstrue from "cronstrue";
import { each, filter, isEmpty } from "lodash";

import getFilesOfType from "../lib/utils/getFilesOfType";
import { Persimon, PersimonContext } from "./Persimon";

export interface PersimonCronParams {
  name: string;
  description?: string;
  schedule: string;
  timeout?: number;
  timezone?: string;
  runOnInit?: boolean;
  resolve(context: PersimonContext): Promise<void>;
  disabled?: boolean;
}

export class PersimonCron {
  name: string;
  description?: string;
  schedule: string;
  timeout?: number;
  timezone?: string;
  cronJob: CronJob;
  blocked = false;
  disabled = false;

  // onTick -- overridden
  async resolve(context: PersimonContext): Promise<void> {
    return;
  }

  constructor(params: PersimonCronParams) {
    this.name = params.name;
    this.description = params.description;
    this.schedule = params.schedule;
    this.timeout = params.timeout;
    this.timezone = params.timezone;
    this.disabled = params.disabled ?? false;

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
          console.debug(
            `🕑🔴 Cronjob ${this.name} did not start because a previous execution is still running.`
          );
          return;
        }

        if (persimon.verbose || persimon.debug) {
          console.debug(`🕑🔵 Cronjob ${this.name} starting now...`);
        }

        this.blocked = true;

        this.resolve(persimon.context).then(() => {
          this.blocked = false;

          if (persimon.verbose || persimon.debug) {
            console.debug(`🕑🟢 Cronjob ${this.name} ended.`);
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
    const cronJobs = <PersimonCron[]>getFilesOfType([persimon.src], ["cron"]);

    each(cronJobs, (cronJob) => {
      cronJob.hydrate(persimon);
    });

    return cronJobs;
  }

  static startJobs(persimon: Persimon) {
    const enabledCronJobs = filter(persimon.cronJobs, (c) => !c.disabled);

    if (isEmpty(enabledCronJobs)) {
      console.info(`\n🕑 No cron jobs detected.`);
      return;
    }

    console.info(`\n🕑 ${persimon.cronJobs.length} cron jobs detected:`);

    each(enabledCronJobs, (c) => {
      c.cronJob.start();

      const translation = cronstrue.toString(c.schedule, {
        use24HourTimeFormat: true,
        verbose: true,
      });

      console.info(`\t${c.name} — ${translation}`);
    });
  }
}
