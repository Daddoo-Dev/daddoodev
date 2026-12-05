export type ViewMapping = {
  width: number;
  height: number;
  convertToViewportPoint(x: number, y: number): [number, number];
  convertToPdfPoint(x: number, y: number): [number, number];
};

export type ScreenRect = {
  left: number;
  top: number;
  width: number;
  height: number;
};

export function fieldToScreen(
  field: { x: number; y: number; width: number; height: number },
  mapping: ViewMapping,
): ScreenRect {
  const [x1, y1] = mapping.convertToViewportPoint(field.x, field.y);
  const [x2, y2] = mapping.convertToViewportPoint(field.x + field.width, field.y + field.height);
  return {
    left: Math.min(x1, x2),
    top: Math.min(y1, y2),
    width: Math.abs(x2 - x1),
    height: Math.abs(y2 - y1),
  };
}

export function screenToField(rect: ScreenRect, mapping: ViewMapping) {
  const [x1, y1] = mapping.convertToPdfPoint(rect.left, rect.top + rect.height);
  const [x2, y2] = mapping.convertToPdfPoint(rect.left + rect.width, rect.top);
  return {
    x: Math.min(x1, x2),
    y: Math.min(y1, y2),
    width: Math.max(8, Math.abs(x2 - x1)),
    height: Math.max(8, Math.abs(y2 - y1)),
  };
}
