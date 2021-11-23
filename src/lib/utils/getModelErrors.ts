import { has, each, find } from "lodash";
import type { PersimonModel } from "../../classes/Model";
import type { PersimonModelAttribute } from "../../classes/ModelAttribute";

export function getModelErrors(model: PersimonModel, models: PersimonModel[]) {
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
  attribute: PersimonModelAttribute,
  models: PersimonModel[]
) {
  const errors: string[] = [];

  if (attribute.isPrimaryKey && attribute.isArray) {
    errors.push(
      `Attribute \`${attribute.name}\` cannot be an array (\`${attribute.params.type}\`) and a primary key.`
    );
  }

  if (attribute.params.required && attribute.params.allowNull) {
    errors.push(
      `Attribute \`${attribute.name}\` cannot be \`required\` and \`allowNull\` at the same time.`
    );
  }

  if (attribute.params.required && attribute.params.defaultsTo) {
    errors.push(
      `Attribute \`${attribute.name}\` cannot be \`required\` and have a \`defaultsTo\` value (\`${attribute.defaultsTo}\`) at the same time.`
    );
  }

  if (attribute.params.type !== "string" && attribute.params.options) {
    errors.push(
      `Attribute \`${attribute.name}\` cannot have \`options\` if it is not of type \`string\` (\`${attribute.params.type}\`)`
    );
  }

  if (attribute.options) {
    const hasDefaultOption = find(
      attribute.options,
      (option) => option.value === attribute.defaultsTo
    );

    if (!hasDefaultOption) {
      errors.push(
        `Attribute \`${attribute.name}\` has a \`defaultsTo\` of \`${attribute.defaultsTo}\` not in \`options\`.`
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
