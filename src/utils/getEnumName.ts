import type { Model } from "../classes/Model";
import type { ModelAttribute } from "../classes/ModelAttribute";
import pascalCase from "./pascalCase";

export default (model: Model, attribute: ModelAttribute) =>
  pascalCase(`${model.name}_${attribute.name}_enum`);
