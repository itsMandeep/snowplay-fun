interface Point {
  x: number;
  y: number;
}
interface Insets {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

// Until a stage is placed, centre the world in the usable area at scale 1.
export function createViewport(width: number, height: number, insets: Insets, scale = 1) {
  const origin = {
    x: (width + insets.left - insets.right) / 2,
    y: (height + insets.top - insets.bottom) / 2,
  };
  const screenToWorld = ({ x, y }: Point) => ({
    x: (x - origin.x) / scale,
    y: (y - origin.y) / scale,
  });
  return {
    origin,
    scale,
    worldToScreen: ({ x, y }: Point) => ({ x: origin.x + x * scale, y: origin.y + y * scale }),
    screenToWorld,
    clientToWorld({ x, y }: Point, rect: Pick<DOMRect, 'left' | 'top' | 'width' | 'height'>) {
      return screenToWorld({
        x: ((x - rect.left) * width) / rect.width,
        y: ((y - rect.top) * height) / rect.height,
      });
    },
  };
}
