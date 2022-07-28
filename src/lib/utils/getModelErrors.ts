import { each, find, has } from "lodash";

import type { Model } from "../../classes/Model";
import type { ModelAttribute } from "../../classes/ModelAttribute";

export function getModelErrors(model: Model, models: Model[]) {
  let errors: string[] = [];

  if (model.singularName === model.pluralName) {
    errors.push(
      `Singular name cannot be the same as plural name (\`${model.singularName}\`).`
    );
  }

  if (!has(model.attributes, model.primaryKey)) {
    errors.push(
      `Attribute \`${model.primaryKey}\` not found in model attributes but defined as \`primaryKey\`.`
    );
  }

  each(model.attributes, (attribute) => {
    errors = [...errors, ...getModelAttributeErrors(attribute, models)];
  });

  return errors;
}

export function getModelAttributeErrors(
  attribute: ModelAttribute,
  models: Model[]
) {
  const errors: string[] = [];

  if (attribute.isPrimaryKey && attribute.isArray) {
    errors.push(
      `Attribute \`${attribute.name}\` cannot be an array (\`${attribute.params.type}\`) and a primary key.`
    );
  }

  if (attribute.params.required && attribute.hasDefaultValue) {
    errors.push(
      `Attribute \`${attribute.name}\` cannot be \`required\` and have a \`defaultValue\` value (\`${attribute.hasDefaultValue}\`) at the same time.`
    );
  }

  if (attribute.params.type !== "string" && attribute.params.options) {
    errors.push(
      `Attribute \`${attribute.name}\` cannot have \`options\` if it is not of type \`string\` (\`${attribute.params.type}\`)`
    );
  }

  if (attribute.options && attribute.hasDefaultValue) {
    const hasDefaultOption = find(
      attribute.options,
      (option) => option.value === attribute.defaultValue
    );

    if (!hasDefaultOption) {
      errors.push(
        `Attribute \`${attribute.name}\` has a \`defaultValue\` of \`${attribute.defaultValue}\` not in \`options\`.`
      );
    }
  }

  if (attribute.type === "model" && !attribute.params.model) {
    errors.push(`Attribute \`${attribute.name}\` has no defined \`model\`.`);
  }

  if (attribute.type === "model") {
    if (attribute.foreignModelName) {
      const foundModel = find(
        models,
        (m) => m.name === attribute.foreignModelName
      );

      if (!foundModel) {
        errors.push(
          `Attribute \`${attribute.name}\` refers to a model (\`${attribute.foreignModelName}\`) that does not exist.`
        );
      }
    } else {
      errors.push(`Attribute \`${attribute.name}\` has no defined \`model\`.`);
    }
  }

  return errors;
}
