import { camelCase } from "lodash";

export default (text: string) => {
  const camel = camelCase(text);
  return camel.slice(0, 1).toUpperCase() + camel.slice(1);
};
