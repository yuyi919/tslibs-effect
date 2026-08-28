import * as Template from "effect/unstable/http/Template";

export type {
  Interpolated,
  InterpolatedWithStream,
  Primitive,
  PrimitiveValue,
} from "effect/unstable/http/Template";

export const template = Template.make;
export const templateStream = Template.stream;
