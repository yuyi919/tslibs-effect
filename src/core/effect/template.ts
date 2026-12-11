import * as Template from "effect/http/Template";

export type {
  Interpolated,
  InterpolatedWithStream,
  Primitive,
  PrimitiveValue,
} from "effect/http/Template";

export const template = Template.make;
export const templateStream = Template.stream;
