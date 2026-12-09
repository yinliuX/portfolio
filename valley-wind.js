// Coordinates follow the painted clumps in the original 1672 × 941 valley.
// Each entry runs from root to tip, with a feathered width, travel and period.
window.createValleyWind = (meadow, tree) => {
  const grass = [
    [406, 803, 465, 616, 83, 21, 4.1],
    [516, 782, 552, 695, 58, 14, 4.5],
    [664, 687, 729, 598, 68, 20, 4.2],
    [801, 620, 838, 558, 56, 12, 3.9],
    [929, 570, 953, 508, 66, 10, 4.5],
    [1108, 522, 1126, 468, 67, 8, 3.8],
    [1025, 916, 968, 740, 75, 22, 4.3],
    [1092, 804, 1106, 655, 78, 19, 4.6],
    [1166, 709, 1193, 580, 63, 16, 4.0],
    [1244, 634, 1303, 541, 72, 13, 4.4],
    [1324, 562, 1374, 471, 64, 9, 4.1],
  ];
  const leaves = [
    [271, 199, 350, 240, 52, 5.8, 7.8],
    [490, 116, 471, 178, 38, 5.6, 8.3],
    [521, 116, 591, 76, 42, 5.2, 9.0],
    [612, 30, 680, 37, 33, 5.1, 8.4],
    [397, 86, 450, 32, 36, 4.6, 8.9],
    [229, 89, 284, 68, 39, 4.0, 9.1],
    [87, 133, 25, 154, 45, 3.9, 8.2],
  ];
  const panels = [
    { plate: meadow, bounds: [313, 439, 1450, 939], clumps: grass, overlay: true },
    { plate: tree, bounds: [0, 0, tree.width, tree.height], clumps: leaves, overlay: false },
  ];
  let wanted = false;
  let frame = 0;
  let time = 0;
  let previous;
  let nextDraw;
  let loading;

  function smooth(from, to, value) {
    const x = Math.max(0, Math.min(1, (value - from) / (to - from)));
    return x * x * (3 - 2 * x);
  }

  function mesh({ bounds: [left, top, right, bottom], clumps, overlay }) {
    const cols = Math.ceil((right - left) / 8);
    const rows = Math.ceil((bottom - top) / 8);
    const shapes = clumps.map(([x, y, tipX, tipY, width, distance, period]) => {
      const height = Math.hypot(tipX - x, tipY - y);
      return { x, y, height, width, distance, rate: 2 * Math.PI / period,
        ux: (tipX - x) / height, uy: (tipY - y) / height };
    });
    const vertices = [];
    const faces = [];
    for (let j = 0; j <= rows; j++) {
      const y = top + j / rows * (bottom - top);
      for (let i = 0; i <= cols; i++) {
        const x = left + i / cols * (right - left);
        let weight = 0;
        let speed = 0;
        let amplitude = 0;
        for (const shape of shapes) {
          const dx = x - shape.x;
          const dy = y - shape.y;
          const rise = (dx * shape.ux + dy * shape.uy) / shape.height;
          const across = Math.abs(dx * shape.uy - dy * shape.ux) / shape.width;
          const bend = smooth(.02, .78, rise) * (1 - smooth(.91, 1.33, rise)) *
            (1 - smooth(.24, 1, across));
          weight += bend;
          amplitude = Math.max(amplitude, bend * shape.distance);
          speed += bend * shape.rate;
        }
        if (overlay) {
          amplitude *= smooth(0, 18, Math.min(x - left, right - x, y - top, bottom - y));
        } else {
          amplitude *= smooth(0, 14, Math.min(x, right - x, y, bottom - y));
        }
        vertices.push(x, y, amplitude, weight ? speed / weight : 1.5);
      }
    }
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++) {
        const a = j * (cols + 1) + i;
        const b = a + 1;
        const c = a + cols + 1;
        const d = c + 1;
        if (!overlay || [a, b, c, d].some(index => vertices[index * 4 + 2] > 0)) {
          faces.push(a, b, c, c, b, d);
        }
      }
    }
    return [new Float32Array(vertices), new Uint16Array(faces)];
  }

  function setup(panel, source, existing) {
    const { plate, bounds: [left, top, right, bottom], overlay } = panel;
    const canvas = existing ?? document.createElement("canvas");
    canvas.className = "valley-wind";
    canvas.width = right - left;
    canvas.height = bottom - top;
    canvas.style.left = `${left - plate.x}px`;
    canvas.style.top = `${top - plate.y}px`;
    const gl = canvas.getContext("webgl", {
      antialias: false, depth: false, stencil: false, premultipliedAlpha: true,
      powerPreference: "low-power",
    });
    if (!gl) return;

    const program = gl.createProgram();
    function attach(type, code) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, code);
      gl.compileShader(shader);
      const ok = gl.getShaderParameter(shader, gl.COMPILE_STATUS);
      if (ok) gl.attachShader(program, shader);
      gl.deleteShader(shader);
      return ok;
    }
    if (!attach(gl.VERTEX_SHADER, `
      attribute vec4 vertex;
      uniform vec4 bounds;
      uniform vec4 plate;
      uniform float seconds;
      uniform bool overlay;
      varying vec2 uv;
      varying float opacity;
      void main() {
        vec2 point = vertex.xy;
        float phase = point.x * .0078 - point.y * .0032;
        float breeze = sin(seconds * 1.53 - phase);
        float gust = max(0.0, breeze);
        float flutter = sin(seconds * vertex.w * 2.07 - phase * 1.41);
        float bend = vertex.z * (.88 * gust * gust + .12 * flutter + .25 * min(breeze, 0.0));
        uv = (point - vec2(bend, bend * .17) - plate.xy) / plate.zw;
        opacity = overlay ? smoothstep(0.0, 2.3, vertex.z) : 1.0;
        gl_Position = vec4((point - bounds.xy) / bounds.zw * vec2(2.0, -2.0) + vec2(-1.0, 1.0), 0.0, 1.0);
      }
    `) || !attach(gl.FRAGMENT_SHADER, `
      #ifdef GL_FRAGMENT_PRECISION_HIGH
      precision highp float;
      #else
      precision mediump float;
      #endif
      uniform sampler2D paint;
      varying vec2 uv;
      varying float opacity;
      void main() { gl_FragColor = texture2D(paint, uv) * opacity; }
    `)) return;
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
    gl.useProgram(program);

    const [vertices, faces] = mesh(panel);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);
    const position = gl.getAttribLocation(program, "vertex");
    gl.enableVertexAttribArray(position);
    gl.vertexAttribPointer(position, 4, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, faces, gl.STATIC_DRAW);
    gl.uniform4f(gl.getUniformLocation(program, "bounds"), left, top, canvas.width, canvas.height);
    gl.uniform4f(gl.getUniformLocation(program, "plate"), plate.x, plate.y, plate.width, plate.height);
    gl.uniform1i(gl.getUniformLocation(program, "overlay"), Number(overlay));
    const clock = gl.getUniformLocation(program, "seconds");

    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    if (gl.getError() !== gl.NO_ERROR) return;
    gl.viewport(0, 0, canvas.width, canvas.height);
    panel.draw = seconds => {
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform1f(clock, seconds);
      gl.drawElements(gl.TRIANGLES, faces.length, gl.UNSIGNED_SHORT, 0);
    };
    if (!existing) {
      canvas.addEventListener("webglcontextlost", event => {
        event.preventDefault();
        delete plate.plane.dataset.windLive;
        panel.draw = undefined;
        if (!panels.some(entry => entry.draw)) stop();
      });
      canvas.addEventListener("webglcontextrestored", () => {
        try { setup(panel, source, canvas); } catch { /* The original painting is still visible. */ }
        if (wanted && panel.draw) {
          activate(panel);
          start();
        }
      });
      plate.plane.append(canvas);
    }
  }

  async function load() {
    // Local files have opaque origins. Import the same original image bytes
    // from a classic script so offline WebGL can upload without a CORS exception.
    if (location.protocol === "file:") {
      await new Promise((resolve, reject) => {
        const script = document.createElement("script");
        script.src = "art/valley-wind-offline.js";
        script.onload = resolve;
        script.onerror = reject;
        document.head.append(script);
      });
    }
    const offline = window.portfolioWindTextures;
    await Promise.allSettled(panels.map(async panel => {
      let source = panel.plate.image;
      if (offline) {
        source = new Image();
        source.src = offline[panel.plate.id];
        await source.decode();
      }
      setup(panel, source);
    }));
    delete window.portfolioWindTextures;
  }

  function tick(now) {
    frame = requestAnimationFrame(tick);
    time += Math.max(0, Math.min(now - previous, 66)) / 1000;
    previous = now;
    if (now + 1.5 < nextDraw) return;
    nextDraw = Math.max(now, nextDraw + 1000 / 30);
    for (const panel of panels) panel.draw?.(time);
  }

  function activate(panel) {
    if (!panel.draw) return;
    panel.draw(time);
    panel.plate.plane.dataset.windLive = "";
  }

  function start() {
    if (frame || !panels.some(panel => panel.draw)) return;
    panels.forEach(activate);
    previous = performance.now();
    nextDraw = previous + 1000 / 30;
    frame = requestAnimationFrame(tick);
  }

  function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
    for (const { plate } of panels) delete plate.plane.dataset.windLive;
  }

  return {
    show(visible) {
      wanted = visible;
      if (!wanted) {
        stop();
        return;
      }
      if (!panels.every(({ plate }) => plate.image.naturalWidth)) return;
      loading ??= load().then(() => { if (wanted) start(); }).catch(() => {});
      start();
    }
  };
};
