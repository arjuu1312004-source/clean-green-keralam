(() => {
  const canvas = document.getElementById('leaf-model');
  const context = canvas.getContext('2d');
  if (!context || typeof ResizeObserver === 'undefined') return;

  const stage = canvas.parentElement;
  const rotate = document.getElementById('rotate-leaf');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const rows = 32;
  const columns = 14;
  let angle = 0.52;
  let targetAngle = angle;
  let animation = 0;

  function surface(t, v) {
    const width = Math.pow(Math.sin(Math.PI * t), 0.92) * (0.67 - 0.19 * t);
    return [
      width * v + 0.12 * t * t,
      1.17 - 2.27 * t,
      0.27 * Math.sin(Math.PI * t) - v * v * width * 0.64 + 0.09 * v * Math.sin(t * 8)
    ];
  }

  function project(point, scale) {
    const [x, y, z] = point;
    const x1 = x * Math.cos(angle) + z * Math.sin(angle);
    const z1 = z * Math.cos(angle) - x * Math.sin(angle);
    const tilt = 0.57;
    const depth = 4.5 / (4.5 - z1);
    return [
      canvas.width * 0.58 + (x1 * Math.cos(tilt) - y * Math.sin(tilt)) * scale * depth,
      canvas.height * 0.62 + (x1 * Math.sin(tilt) + y * Math.cos(tilt)) * scale * depth,
      z1
    ];
  }

  function trace(points) {
    context.beginPath();
    points.forEach(([x, y], index) => {
      if (index) context.lineTo(x, y);
      else context.moveTo(x, y);
    });
  }

  function draw() {
    context.clearRect(0, 0, canvas.width, canvas.height);
    const scale = Math.min(canvas.width, canvas.height) * 0.36;
    const mesh = Array.from({ length: rows + 1 }, (_, row) =>
      Array.from({ length: columns + 1 }, (_, column) =>
        project(surface(row / rows, 2 * column / columns - 1), scale)));
    const faces = [];
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < columns; col++) {
        const points = [mesh[row][col], mesh[row + 1][col], mesh[row + 1][col + 1], mesh[row][col + 1]];
        faces.push({
          points,
          depth: points.reduce((sum, point) => sum + point[2], 0),
          light: Math.sin(row / rows * Math.PI) * 8 + Math.cos(angle + (col / columns - 0.6) * 2.4) * 19
            + 9 * (1 - Math.abs(col / columns - 0.5) * 2)
        });
      }
    }
    faces.sort((first, second) => first.depth - second.depth);
    for (const face of faces) {
      trace(face.points);
      context.closePath();
      const color = `hsl(${84 + face.light * 0.22} 63% ${34 + face.light}%)`;
      context.fillStyle = color;
      context.strokeStyle = color;
      context.lineWidth = 1.25;
      context.fill();
      context.stroke();
    }
    context.lineCap = 'round';
    context.lineWidth = scale / 34;
    context.strokeStyle = '#edfaba8a';
    trace(mesh.map((row) => row[columns / 2]));
    context.stroke();

    context.lineWidth = scale / 75;
    for (let row = 5; row < rows - 5; row += 4) {
      for (const side of [-1, 1]) {
        const veins = Array.from({ length: 11 }, (_, i) =>
          project(surface((row + i * 0.45) / rows, side * i * 0.087), scale));
        trace(veins);
        context.stroke();
      }
    }
    context.lineWidth = scale / 17;
    context.strokeStyle = '#bddb82';
    trace([project([0.02,-1.38,-0.05], scale), project(surface(1, 0), scale)]);
    context.stroke();
  }

  function animate() {
    angle += (targetAngle - angle) * 0.12;
    if (Math.abs(angle - targetAngle) < 0.003) {
      angle = targetAngle;
      animation = 0;
      draw();
      return;
    }
    draw();
    animation = requestAnimationFrame(animate);
  }

  new ResizeObserver(() => {
    const pixelRatio = Math.min(devicePixelRatio, 2);
    canvas.width = Math.round(stage.clientWidth * pixelRatio);
    canvas.height = Math.round(stage.clientHeight * pixelRatio);
    draw();
    stage.classList.add('loaded');
  }).observe(stage);

  rotate.hidden = false;
  rotate.addEventListener('click', () => {
    targetAngle += Math.PI / 3;
    if (reducedMotion.matches) {
      angle = targetAngle;
      draw();
    } else if (!animation) {
      animation = requestAnimationFrame(animate);
    }
  });
})();
