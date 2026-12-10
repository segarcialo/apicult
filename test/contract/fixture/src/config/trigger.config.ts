import { log, Trigger } from "apicult";

export default new Trigger({
  async onBeforeStart(context) {
    log.info("CUSTOM BEFORESTART");
  },
});
