import chalk from "chalk";
import { CronJob } from "cron";
import cronstrue from "cronstrue";

import { Apicult, Context, log } from "@/classes/Apicult";
import { NumericRange } from "@/lib/interfaces/NumericRange";
import { parseCronScheduleObject } from "@/lib/utils/cron";
import getFilesOfType from "@/lib/utils/getFilesOfType";
import { isEmpty } from "@/lib/utils/lodash";

export const CRON_SCHEDULE_WEEK_DAY_NAMES = [
  "sunday",
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday",
] as const;

export const CRON_SCHEDULE_MONTH_NAMES = [
  "january",
  "february",
  "march",
  "april",
  "may",
  "june",
  "july",
  "august",
  "september",
  "october",
  "november",
  "december",
] as const;

export type CronScheduleEvery = "*";
export type CronScheduleSecondsEnum = NumericRange<0, 59>;
export type CronScheduleMinutesEnum = NumericRange<0, 59>;
export type CronScheduleHoursEnum = NumericRange<0, 24>;
export type CronScheduleDaysEnum = NumericRange<0, 31>;
export type CronScheduleWeekDaysEnum = NumericRange<0, 7>;
export type CronScheduleWeekDaysNamesEnum =
  typeof CRON_SCHEDULE_WEEK_DAY_NAMES[number];
export type CronScheduleMonthsEnum = NumericRange<1, 12>;
export type CronScheduleMonthsNamesEnum =
  typeof CRON_SCHEDULE_MONTH_NAMES[number];

type CronScheduleParam<T> =
  | T
  | T[]
  | CronScheduleEvery
  | {
      every?: T;
      range?: [T, T];
    };

export interface CronScheduleParams {
  seconds?: CronScheduleParam<CronScheduleSecondsEnum>;
  minutes?: CronScheduleParam<CronScheduleMinutesEnum>;
  hours?: CronScheduleParam<CronScheduleHoursEnum>;
  days?: CronScheduleParam<CronScheduleDaysEnum>;
  weekDays?:
    | CronScheduleParam<CronScheduleWeekDaysEnum>
    | CronScheduleParam<CronScheduleWeekDaysNamesEnum>;
  months?:
    | CronScheduleParam<CronScheduleMonthsEnum>
    | CronScheduleParam<CronScheduleMonthsNamesEnum>;
}
export interface CronParams {
  name: string;
  description?: string;
  schedule: string | CronScheduleParams;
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
    this.schedule = parseCronScheduleObject(params.schedule);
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

    cronJobs.forEach((cronJob) => {
      cronJob.hydrate(apicult);
    });

    return cronJobs;
  }

  static startJobs(apicult: Apicult) {
    const enabledCronJobs = apicult.cronJobs.filter((c) => !c.disabled);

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

    enabledCronJobs.forEach((job) => {
      job.cronJob.start();

      const translation = cronstrue.toString(job.schedule, {
        use24HourTimeFormat: true,
        verbose: true,
      });

      log.info(`\t${job.name} ${chalk.dim(`-> ${translation}`)}`);
    });
  }
}
