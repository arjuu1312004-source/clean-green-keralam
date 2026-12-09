function makeMesh(rows, columns, surface) {
  const vertices = [];
  const faces = [];
  for (let row = 0; row <= rows; row++) {
    for (let column = 0; column <= columns; column++) {
      vertices.push(surface(row / rows, column / columns));
      if (row === rows || column === columns) continue;
      const index = row * (columns + 1) + column;
      faces.push([index, index + 1, index + columns + 2, index + columns + 1]);
    }
  }
  return { vertices, faces };
}

function leafSurface(t, across) {
  const u = across * 2 - 1;
  const width = Math.pow(Math.sin(Math.PI * t), 0.82) * (0.45 + 0.23 * t);
  return [
    u * width + 0.24 * (1 - t) ** 2,
    -1.13 + 2.26 * t,
    0.25 * Math.sin(Math.PI * t) - 0.37 * u * u * width + u * 0.1 * Math.sin(t * 8)
  ];
}

function dropSurface(t, around) {
  const ring = Math.pow(Math.sin(Math.PI * t), 0.88) * (0.17 + 0.77 * t);
  const angle = around * Math.PI * 2;
  return [ring * Math.cos(angle), -1.22 + 2.18 * t, ring * Math.sin(angle)];
}

const leaf = makeMesh(22, 10, leafSurface);
const drop = makeMesh(22, 26, dropSurface);
const veins = [Array.from({ length: 28 }, (_, index) => leafSurface(index / 27, 0.5))];
for (const t of [0.19, 0.31, 0.43, 0.55, 0.67, 0.79]) {
  for (const side of [-1, 1]) {
    veins.push(Array.from({ length: 9 }, (_, index) => {
      const progress = index / 8;
      return leafSurface(t - 0.12 * progress, 0.5 + side * 0.41 * progress);
    }));
  }
}

function orient([x, y, z], yaw, roll) {
  const turnedX = x * Math.cos(yaw) + z * Math.sin(yaw);
  const turnedZ = z * Math.cos(yaw) - x * Math.sin(yaw);
  return [
    turnedX * Math.cos(roll) - y * Math.sin(roll),
    turnedX * Math.sin(roll) + y * Math.cos(roll),
    turnedZ
  ];
}

function faceColor([a, b, c], material) {
  const u = b.map((value, index) => value - a[index]);
  const v = c.map((value, index) => value - a[index]);
  const normal = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  const length = Math.hypot(...normal) || 1;
  const side = normal[2] < 0 ? -1 : 1;
  const [x, y, z] = normal.map(value => value * side / length);
  const diffuse = Math.max(0, -0.44 * x - 0.52 * y + 0.72 * z);
  const shine = Math.max(0, -0.26 * x - 0.36 * y + 0.89 * z) ** 14;
  const edge = (1 - Math.abs(z)) ** 3;
  const light = material === 'leaf' ? 26 + 31 * diffuse + 11 * shine : 23 + 34 * diffuse + 27 * shine + 10 * edge;
  const hue = material === 'leaf' ? 106 - 29 * diffuse : 192 - 20 * diffuse;
  const saturation = material === 'leaf' ? 63 : 63 - 20 * shine;
  return `hsl(${hue} ${saturation}% ${light}%)`;
}

export function createHeroModels(canvas) {
  const context = canvas.getContext('2d');
  if (!context) return null;

  function drawObject(mesh, settings) {
    const { x, y, size, yaw, roll, material } = settings;
    const transformed = mesh.vertices.map(point => orient(point, yaw, roll));
    const project = ([px, py, pz]) => {
      const perspective = 5 / (5 - pz);
      return [x + px * size * perspective, y + py * size * perspective];
    };
    const projected = transformed.map(project);
    const faces = mesh.faces.map((indices) => ({
      indices,
      depth: indices.reduce((sum, index) => sum + transformed[index][2], 0)
    })).sort((first, second) => first.depth - second.depth);

    for (const { indices } of faces) {
      const points = indices.map(index => projected[index]);
      context.beginPath();
      context.moveTo(...points[0]);
      points.slice(1).forEach(point => context.lineTo(...point));
      context.closePath();
      const color = faceColor(indices.map(index => transformed[index]), material);
      context.fillStyle = color;
      context.strokeStyle = color;
      context.lineWidth = 1.25;
      context.fill();
      context.stroke();
    }

    if (material !== 'leaf') return;
    context.lineCap = 'round';
    veins.forEach((vein, index) => {
      const points = vein.map(point => project(orient(point, yaw, roll)));
      context.beginPath();
      context.moveTo(...points[0]);
      points.slice(1).forEach(point => context.lineTo(...point));
      context.strokeStyle = index ? '#e7f9a465' : '#e9ffb6bd';
      context.lineWidth = Math.max(0.7, size * (index ? 0.014 : 0.024));
      context.stroke();
    });
  }

  return (seconds, pointer) => {
    const { width, height } = canvas;
    if (!width || !height) return;
    context.clearRect(0, 0, width, height);
    const scale = Math.min(height, width * 0.72);
    const breeze = Math.sin(seconds * 1.14);
    drawObject(leaf, {
      x: width * 0.36,
      y: height * 0.43 + breeze * scale * 0.04,
      size: scale * 0.325,
      yaw: 0.38 + 0.49 * breeze + pointer * 0.15,
      roll: 0.65 + 0.11 * breeze,
      material: 'leaf'
    });
    drawObject(drop, {
      x: width * 0.72,
      y: height * 0.61 + Math.sin(seconds * 1.26 + 0.6) * scale * 0.06,
      size: scale * 0.235,
      yaw: seconds * 0.38 + pointer * 0.17,
      roll: -0.28 + Math.cos(seconds * 0.92) * 0.13,
      material: 'water'
    });
  };
}
