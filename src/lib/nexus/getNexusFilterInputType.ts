import { inputObjectType } from "nexus";
import { InputDefinitionBlock } from "nexus/dist/core";

import { ModelAttribute } from "@/classes/ModelAttribute";
import { isEmpty } from "@/lib/utils/lodash";

// const MAX_FILTER_DEPTH = 5;

import type { Model } from "@/classes/Model";
export default function getNexusFilterInputType(
  model: Model<any>,
  ignoredAttributes: ModelAttribute[] = []
) {
  const ignoredAttributeNames = ignoredAttributes.map(
    (item) => `${model.name}.${item}`
  );

  const attributesFilterTypeDef = inputObjectType({
    name: model.getNexusFilterAttributeInputTypeName(ignoredAttributes),
    description: ignoredAttributes.length
      ? `Possible attribute filters for ${
          model.name
        } without ${ignoredAttributeNames.join(", ")}`
      : `Possible attribute filters for ${model.name}`,
    definition(t) {
      computeFilterFields({
        model,
        t,
        ignoredAttributes,
        visitedAttributes: [],
      });
    },
  });

  const outputFilterTypeDef = inputObjectType({
    name: model.getNexusFilterInputTypeName(ignoredAttributes),
    description: ignoredAttributes.length
      ? `Possible filters for ${
          model.name
        } without ${ignoredAttributeNames.join(", ")}`
      : `Possible filters for ${model.name}`,
    definition(t) {
      // Add individual AND filters for all attributes
      computeFilterFields({
        model,
        t,
        ignoredAttributes,
        visitedAttributes: [],
      });

      // Add an OR filter
      t.nullable.list.nonNull.field({
        name: "OR",
        description: ignoredAttributeNames.length
          ? `Possible OR attribute filters for ${
              model.name
            } without ${ignoredAttributeNames.join(", ")}`
          : `Possible OR attribute filters for ${model.name}`,
        type: attributesFilterTypeDef,
      });
    },
  });

  return outputFilterTypeDef;
}

interface ComputeFilterFieldsParams {
  model: Model<any>;
  t: InputDefinitionBlock<string>;
  ignoredAttributes: ModelAttribute[];
  visitedAttributes: ModelAttribute[];
}

function computeFilterFields(params: ComputeFilterFieldsParams) {
  const { model, t, ignoredAttributes, visitedAttributes } = params;
  const ignoredAttributeNames = ignoredAttributes.map((item) => item.name);

  // if (count > MAX_FILTER_DEPTH) {
  //   return;
  // }

  Object.values(model.attributes).forEach((attribute) => {
    if (attribute.private || ignoredAttributeNames.includes(attribute.name)) {
      return;
    }

    /**
     * If related attribute is a model, provide filters for the foreign model
     *
     * Apply the filter names with underscores in the form `${modelName}_${attribute_name}`. I.e.:
     *
     * input TicketFilterInput {
     *     id: IntegerFilterInput
     *     subject: StringFilterInput
     *     user_id: StringFilterInput
     *     user_name: StringFilterInput
     *     user_email: StringFilterInput
     * }
     */
    if (attribute.type === "model") {
      const foreignScalar = attribute.foreignModelPrimaryKey.scalar;

      // First, provide a filter for the foreign model's PK
      if (!isEmpty(foreignScalar.prismaFilters)) {
        if (attribute.isArray && foreignScalar.nexusFilterArrayTypeName) {
          t.nullable.field({
            name: getAttributeFilterName(
              attribute.foreignAttributeName,
              params
            ),
            description: `Filters records where ${getAttributeFilterDescriptionName(
              `${attribute.foreignModel.name}.${attribute.foreignModelPrimaryKey.name}`,
              params
            )} meets certain parameters`,
            type: foreignScalar.nexusFilterArrayTypeName,
          });

          return;
        }

        if (!attribute.isArray && foreignScalar.nexusFilterTypeName) {
          // If it refers to a model of a visited attribute, filter is not applied to prevent infinite loops
          const isLoop = visitedAttributes.some(
            (visitedAttribute) =>
              visitedAttribute.model.name === attribute.foreignModel.name
          );

          if (isLoop) {
            return;
          }

          t.nullable.field({
            name: getAttributeFilterName(
              attribute.foreignAttributeName,
              params
            ),
            description: `Filters records where ${getAttributeFilterDescriptionName(
              `${attribute.foreignModel.name}.${attribute.foreignModelPrimaryKey.name}`,
              params
            )} meets certain parameters`,
            type: foreignScalar.nexusFilterTypeName,
          });
        }
      }

      // model: Model<any>;
      // t: InputDefinitionBlock<string>;
      // ignoredAttributes: ModelAttribute[];
      //     visitedAttributes: ModelAttribute[];

      computeFilterFields({
        model: attribute.foreignModel,
        t,
        visitedAttributes: [...visitedAttributes, attribute],
        ignoredAttributes: [],
      });
      return;
    }

    if (
      !isEmpty(attribute.scalar.prismaFilters) &&
      attribute.scalar.nexusFilterTypeName
    ) {
      t.nullable.field({
        name: getAttributeFilterName(attribute.name, params),
        description: `Filters records where ${getAttributeFilterDescriptionName(
          `${model.name}.${attribute.name}`,
          params
        )} meets certain parameters`,
        type: attribute.scalar.nexusFilterTypeName,
      });
    }
  });
}

function getAttributeFilterName(
  name: string,
  params: Omit<ComputeFilterFieldsParams, "t">
) {
  const visitedAttributeNames = params.visitedAttributes.map(
    (item) => item.name
  );
  return [...visitedAttributeNames, name].join("_");
}

function getAttributeFilterDescriptionName(
  name: string,
  params: Omit<ComputeFilterFieldsParams, "t">
) {
  const [firstVisitedAttribute] = params.visitedAttributes;
  const originalModel = firstVisitedAttribute?.model || params.model;
  const visitedAttributeNames = params.visitedAttributes.map(
    (item) => item.name
  );
  return [originalModel.name, ...visitedAttributeNames, name].join(".");
}
