import chalk from "chalk";
import { CronJob } from "cron";
import cronstrue from "cronstrue";
import { each, filter, isEmpty } from "lodash";

import getFilesOfType from "@/lib/utils/getFilesOfType";

import { Apicult, Context, log } from "./Apicult";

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

  hydrate(apicult: Apicult) {
    if (this.disabled) {
      return;
    }

    this.cronJob = new CronJob(
      this.schedule,
      async () => {
        if (this.blocked) {
          log.verbose(
            `🔴 Cronjob ${this.name} did not start because a previous execution is still running`
          );
          return;
        }

        log.verbose(`🔵 Cronjob ${this.name} starting now...`);

        this.blocked = true;

        this.resolve(apicult.context).then(() => {
          this.blocked = false;

          log.verbose(`🟢 Cronjob ${this.name} ended`);
        });
      },
      null,
      false,
      this.timezone,
      apicult.context
    );
  }

  static getCronJobs(apicult: Apicult) {
    const cronJobs = getFilesOfType<Cron>({
      dirs: [apicult.distDir],
      types: ["cron"],
      serializeName(object) {
        return object.name;
      },
    });

    each(cronJobs, (cronJob) => {
      cronJob.hydrate(apicult);
    });

    return cronJobs;
  }

  static startJobs(apicult: Apicult) {
    const enabledCronJobs = filter(apicult.cronJobs, (c) => !c.disabled);

    if (isEmpty(enabledCronJobs)) {
      log.verbose(`🕑 No cron jobs`);
      return;
    }

    log.info(
      chalk.bold(
        `🕑 ${apicult.cronJobs.length} cron job${
          apicult.cronJobs.length > 1 ? "s" : ""
        }:`
      )
    );

    each(enabledCronJobs, (job) => {
      job.cronJob.start();

      const translation = cronstrue.toString(job.schedule, {
        use24HourTimeFormat: true,
        verbose: true,
      });

      log.info(`\t${job.name} ${chalk.dim(`-> ${translation}`)}`);
    });
  }
}
