import { reduce, camelCase } from "lodash";

// types
import type Model from "../classes/Model";

const getGraphQLType = (type: string) =>
  ({
    string: "String",
    number: "Int",
    boolean: "Boolean",
  }[type] || null);

export const toResolver = (model: Model) => {
  // Se tiene que recorrer todo el modelo para sacar atributos

  return reduce(
    model.attributes,
    (memo, attribute, attributeName) => {
      const safeAttributeName = camelCase(attributeName);
      const functionName = camelCase(
        `resolve_${attributeName}_from_${model.name}`
      );

      let fn;

      // Si son atributos normales
      if (!attribute.model) {
        fn = {
          [functionName](parent: any, args: any, context: any): any {
            return parent[attributeName];
          },
        }[functionName];
      } else {
        fn = {
          [functionName](parent: any, args: any, context: any): any {
            return parent[attributeName];
          },
        }[functionName];
      }

      return {
        ...memo,
        [safeAttributeName]: fn,
      };
    },
    {}
  );
};
