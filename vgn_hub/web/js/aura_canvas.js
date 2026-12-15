(() => {
  "use strict";
  const app = window.VgnApp;
  const tau = Math.PI * 2;
  // Official 180 × 104 Dragonfly, shared with the lobby SVG. Anchor at (90, 44).
  const VGN_WING_POINTS = "180,0 120.1,27.9 116.4,32.4 100.2,38.4 95.4,34.5 96.5,40 110.1,56.8 109.9,51.2 114.6,60.6 130.3,61.2 145.6,67.9 112.4,43.9 132.6,45.3 151.5,27.6 136.1,30.5 156.8,22 164.8,11.8";
  const wing = VGN_WING_POINTS.split(" ").map(point => {
    const [x, y] = point.split(",").map(Number);
    return [(x - 90) / 90, (y - 44) / 44];
  });
  const emitters = [0, 16, 15, 14, 13, 12, 10, 9, 8];
  const tiers = {
    basic:   { span: .68, speed: .55, count: 30, shimmer: 1, ghost: .06,
      colors: ["#38bdf8", "#67e8f9", "#e0faff", "#e0faff", "#0ea5e9"] },
    supreme: { span: .86, speed: 1, count: 48, shimmer: 1, ghost: .23,
      colors: ["#ff0033", "#ff2e55", "#fff0f4", "#ffe4eb", "#ff0033"] },
    apex:    { span: .96, speed: 1.6, count: 66, shimmer: 2, ghost: .42,
      colors: ["#ff0033", "#ff335c", "#ffffff", "#ffd6de", "#ff0033"] },
  };
  for (const tier of Object.values(tiers)) {
    tier.rgb = tier.colors.flatMap(hex => hex.slice(1).match(/../g).map(c => parseInt(c, 16)));
  }

  function heroTier(state) {
    if (state.fps_mode !== 1) return "basic";
    return state.latency_mode === 1 ? "apex" : "supreme";
  }

  let current = null;
  let target = tiers.basic;

  function syncHeroAura(tier, ignite = false) {
    const next = tiers[tier];
    if (!next || target === next) return;
    const upgrade = next.span > target.span;
    target = next;
    current?.change(ignite && upgrade);
  }

  function unmountHeroAura() {
    current?.dispose();
    current = null;
  }

  function mountHeroAura(canvas, hero) {
    if (current?.canvas === canvas) return;
    unmountHeroAura();
    const ctx = canvas?.getContext("2d");
    if (!ctx || !hero) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sparks = Array.from({ length: tiers.apex.count }, () => ({
      rise: .15 + Math.random() * .55, seed: Math.random(), rate: .7 + Math.random(),
    }));
    let width, height, dpr, frame = null, last = null;
    let time = 0, shine = .52, burst = 1;
    let x = 0, y = 0, aimX = 0, aimY = 0;
    const live = { ...target, rgb: [...target.rgb] };

    function draw(dt) {
      const blend = motion.matches ? 1 : 1 - Math.exp(-8 * dt);
      for (const key of ["span", "speed", "count", "shimmer", "ghost"]) {
        live[key] += (target[key] - live[key]) * blend;
      }
      const colors = [];
      for (let i = 0; i < live.rgb.length; i += 3) {
        const channels = [];
        for (let j = i; j < i + 3; j++) {
          live.rgb[j] += (target.rgb[j] - live.rgb[j]) * blend;
          channels.push(Math.round(live.rgb[j]));
        }
        colors.push(channels.join(","));
      }
      const [aura, metal, core, silver] = colors.map(rgb => "rgb(" + rgb + ")");
      const tint = (index, alpha) => `rgba(${colors[index]},${alpha})`;
      time += dt * live.speed;
      shine = (shine + dt * live.shimmer * .37) % 1;
      x += (aimX - x) * blend;
      y += (aimY - y) * blend;
      const w = width * live.span / 2;
      const h = Math.min(height * .39, w * 44 / 90);
      const power = live.speed;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);
      ctx.globalCompositeOperation = "lighter";
      ctx.lineCap = "butt";
      ctx.lineJoin = "miter";
      ctx.miterLimit = 6;
      ctx.translate(width / 2 + x, height / 2 + y);

      function stroke(color, size, alpha) {
        ctx.strokeStyle = color;
        ctx.lineWidth = size;
        ctx.globalAlpha = alpha;
        ctx.stroke();
      }
      function laser(strength) {
        stroke(aura, 14, .10 * strength);
        stroke(aura, 3.2, .72 * strength);
        stroke(core, 1.2, .91 * strength);
      }

      const radius = Math.min(height * .42, w * .65);
      const glow = radius * 1.34;
      const furnace = ctx.createRadialGradient(0, 0, 0, 0, 0, glow);
      furnace.addColorStop(0, "#ffffff");
      furnace.addColorStop(.09, tint(1, .82));
      furnace.addColorStop(.42, tint(4, .54));
      furnace.addColorStop(.72, tint(4, .19));
      furnace.addColorStop(1, tint(4, 0));
      ctx.globalAlpha = .32 + .38 * power + .05 * Math.sin(time * 3);
      ctx.fillStyle = furnace;
      ctx.fillRect(-glow, -glow, glow * 2, glow * 2);

      // Build in CSS pixels so expanding silhouettes retain thin, even edges.
      function silhouette(scale) {
        ctx.beginPath();
        for (const [u, v] of wing) ctx.lineTo(u * w * scale, v * h * scale);
        ctx.closePath();
      }
      const pulse = Math.sin(time * 2.6);
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.translate(x * .6, y * .6);
        ctx.scale(side, 1);
        silhouette(1.12 + live.ghost * (.13 + .06 * pulse));
        stroke(aura, 5, live.ghost * .24);
        stroke(metal, 1.4, live.ghost * (1 + .32 * pulse));
        if (burst < 1) {
          silhouette(1 + .42 * (1 - (1 - burst) ** 3));
          stroke(silver, 2, .66 * (1 - burst));
        }
        ctx.restore();
      }

      // Sweep beyond both ends before wrapping, including on a mid-pass tier change.
      const peak = (shine * 1.65 - .27) * w;
      const sweep = () => ctx.createLinearGradient(peak - w, w * .24, peak + w, -w * .24);
      // Fade the trailing tint back to the leading tint before the next pass.
      const reset = Math.max(0, (shine - .8) * 5);
      const glint = sweep();
      glint.addColorStop(.44, tint(0, .14 - .1 * reset));
      glint.addColorStop(.5, "rgba(255,255,255,.28)");
      glint.addColorStop(.56, tint(0, .04));
      const vein = sweep();
      vein.addColorStop(.39, tint(1, .52));
      vein.addColorStop(.5, core);
      vein.addColorStop(.61, tint(1, .52));
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.scale(side, 1);
        silhouette(1);
        ctx.globalAlpha = 1;
        ctx.fillStyle = glint;
        ctx.fill();
        laser(.67 + power * .22);

        ctx.beginPath();
        for (const tip of [0, 13, 10]) {
          const [u, v] = wing[tip];
          ctx.moveTo(0, 0);
          ctx.lineTo(u * w, v * h);
        }
        stroke(vein, 1, .63 + .21 * power);
        ctx.restore();
      }

      for (let i = 0; i < 3; i++) {
        const u = (time*.32 + i/3) % 1;
        ctx.beginPath();
        const start = time*.4 + i*2;
        ctx.arc(0, 0, radius*(.54 + .57*u), start, start + tau*.82);
        stroke(metal, 1.3, .34 * power * Math.sin(Math.PI*u));
        stroke(silver, .55, .23 * power * Math.sin(Math.PI*u));
      }
      ctx.save();
      ctx.rotate(-.32);
      const flare = ctx.createLinearGradient(-w*.72, 0, w*.72, 0);
      flare.addColorStop(0, "transparent");
      flare.addColorStop(.35, silver);
      flare.addColorStop(.65, core);
      flare.addColorStop(1, "transparent");
      ctx.beginPath();
      ctx.moveTo(-w*.72, 0);
      ctx.lineTo(w*.72, 0);
      stroke(flare, 1.2, .42 + .17 * Math.sin(shine*tau));
      ctx.restore();

      sparks.forEach(({ rise, seed, rate }, i) => {
        if (i >= live.count) return;
        const side = i % 2 ? -1 : 1;
        const [u, v] = wing[emitters[Math.floor(i / 2) % emitters.length]];
        const age = (seed + time * .83 * rate) % 1;
        const distance = age * rate * 42;
        const length = rate * power * 5;
        const sx = side * (u * w + distance);
        const sy = v * h - distance * rise;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + side * length, sy - length * rise);
        stroke(i % 3 ? metal : core, rate, Math.sin(Math.PI * age) * Math.min(1, live.count - i));
      });

      if (burst < 1) {
        const r = radius*.56 + (w-radius*.56)*(1-(1-burst)**3);
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, tau);
        laser(1-burst);
        ctx.beginPath();
        for (let i = 0; i < 32; i++) {
          const angle = tau*i/32;
          const reach = r*(.74 + sparks[i].seed*.26);
          const dx = Math.cos(angle), dy = Math.sin(angle);
          ctx.moveTo(dx*reach, dy*reach);
          ctx.lineTo(dx*(reach+14), dy*(reach+14));
        }
        stroke(core, 1.5, 1-burst);
        burst += dt/.62;
      }
    }

    function stop() {
      if (frame !== null) window.cancelAnimationFrame(frame);
      frame = last = null;
    }
    function paint(now) {
      frame = null;
      if (!canvas.isConnected) return unmountHeroAura();
      if (document.hidden || !width || !height) return;
      draw(last === null ? 0 : Math.min(.05, (now-last)/1000));
      last = now;
      if (!motion.matches) frame = window.requestAnimationFrame(paint);
    }
    function restart() {
      stop();
      if (motion.matches) {
        burst = 1;
        resetPointer();
      }
      paint(performance.now());
    }
    function resize() {
      const rect = hero.getBoundingClientRect();
      const scale = Math.min(window.devicePixelRatio || 1, 1.5);
      if (width === rect.width && height === rect.height && dpr === scale) return;
      width = rect.width;
      height = rect.height;
      dpr = scale;
      canvas.width = Math.round(width*dpr);
      canvas.height = Math.round(height*dpr);
      restart();
    }
    function pointer(event) {
      if (motion.matches || !width || !height) return;
      const rect = hero.getBoundingClientRect();
      aimX = ((event.clientX-rect.left)/width - .5)*14;
      aimY = ((event.clientY-rect.top)/height - .5)*10;
    }
    function resetPointer() { aimX = aimY = 0; }

    const observer = window.ResizeObserver && new window.ResizeObserver(resize);
    current = {
      canvas,
      change(ignite) {
        burst = ignite && !document.hidden ? 0 : 1;
        if (motion.matches) restart();
      },
      dispose() {
        stop();
        observer?.disconnect();
        window.removeEventListener("resize", resize);
        document.removeEventListener("visibilitychange", restart);
        motion.removeEventListener("change", restart);
        hero.removeEventListener("pointermove", pointer);
        hero.removeEventListener("pointerleave", resetPointer);
      },
    };
    if (observer) observer.observe(hero);
    else window.addEventListener("resize", resize);
    document.addEventListener("visibilitychange", restart);
    motion.addEventListener("change", restart);
    hero.addEventListener("pointermove", pointer);
    hero.addEventListener("pointerleave", resetPointer);
    resize();
  }

  Object.assign(app, { VGN_WING_POINTS, heroTier, mountHeroAura, syncHeroAura, unmountHeroAura });
})();
