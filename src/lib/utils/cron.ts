import {
  CRON_SCHEDULE_MONTH_NAMES,
  CRON_SCHEDULE_WEEK_DAY_NAMES,
  CronParams,
  CronScheduleParams,
} from "@/classes/Cron";

/**
 * Cron util functions
 */
export function parseCronScheduleObject(params: CronParams["schedule"]) {
  if (typeof params === "string") {
    return params;
  }

  return [
    cronScheduleParamToString(params.seconds, [], "0"),
    cronScheduleParamToString(params.minutes),
    cronScheduleParamToString(params.hours),
    cronScheduleParamToString(params.days),
    cronScheduleParamToString(params.months, [
      undefined,
      ...CRON_SCHEDULE_MONTH_NAMES,
    ] as any),
    cronScheduleParamToString(
      params.weekDays,
      CRON_SCHEDULE_WEEK_DAY_NAMES as any
    ),
  ].join(" ");
}

function cronScheduleParamToString(
  param?: CronScheduleParams[keyof CronScheduleParams],
  dictionary: string[] = [],
  defaultValue = "*"
) {
  if (!param) {
    return defaultValue;
  }

  if (typeof param === "number") {
    return param.toString();
  }

  if (typeof param === "string") {
    return dictionary.indexOf(param);
  }

  if (Array.isArray(param)) {
    return param
      .map((item) =>
        typeof item === "string" ? dictionary.indexOf(item) : item
      )
      .join(",");
  }

  if (typeof param === "object") {
    let value = defaultValue;

    if (param.range) {
      const from =
        typeof param.range[0] === "string"
          ? dictionary.indexOf(param.range[0])
          : param.range[0];

      const to =
        typeof param.range[1] === "string"
          ? dictionary.indexOf(param.range[1])
          : param.range[1];

      value = [from, to].sort().join("-");
    }

    return param.every ? `${value}/${param.every}` : value;
  }
}
