import {writeFile} from "node:fs/promises";
import {PNG} from "pngjs";

const sizes = [32, 180, 192, 512];
const barPattern = [3, 5, 2, 4, 2, 6, 3, 2, 5, 3, 4];

function insideRoundedSquare(x, y, size, radius) {
  const nearestX = Math.max(radius, Math.min(size - radius - 1, x));
  const nearestY = Math.max(radius, Math.min(size - radius - 1, y));
  return Math.hypot(x - nearestX, y - nearestY) <= radius;
}

function setPixel(png, x, y, red, green, blue, alpha = 255) {
  const index = (y * png.width + x) * 4;
  png.data[index] = red;
  png.data[index + 1] = green;
  png.data[index + 2] = blue;
  png.data[index + 3] = alpha;
}

function fillRect(png, left, top, width, height, color) {
  for (let y = top; y < Math.min(png.height, top + height); y += 1) {
    for (let x = left; x < Math.min(png.width, left + width); x += 1) setPixel(png, x, y, ...color);
  }
}

function createIcon(size) {
  const png = new PNG({width: size, height: size});
  const radius = size * .23;
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      if (!insideRoundedSquare(x, y, size, radius)) {
        setPixel(png, x, y, 0, 0, 0, 0);
        continue;
      }
      const blend = y / Math.max(1, size - 1);
      setPixel(png, x, y, 255, Math.round(183 - blend * 43), Math.round(86 - blend * 48));
    }
  }

  const dark = [23, 16, 10, 255];
  const gap = Math.max(1, Math.round(size * .013));
  const totalUnits = barPattern.reduce((sum, width) => sum + width, 0);
  const usableWidth = Math.round(size * .66);
  const unit = Math.max(1, Math.floor((usableWidth - gap * (barPattern.length - 1)) / totalUnits));
  const actualWidth = barPattern.reduce((sum, width) => sum + width * unit, 0) + gap * (barPattern.length - 1);
  let left = Math.floor((size - actualWidth) / 2);
  const top = Math.round(size * .22);
  const height = Math.round(size * .48);
  for (const width of barPattern) {
    fillRect(png, left, top, width * unit, height, dark);
    left += width * unit + gap;
  }
  fillRect(png, Math.round(size * .27), Math.round(size * .77), Math.round(size * .46), Math.max(1, Math.round(size * .035)), [23,16,10,70]);
  return PNG.sync.write(png);
}

await Promise.all(sizes.map((size) => writeFile(new URL(`../static/icons/icon-${size}.png`, import.meta.url), createIcon(size))));
