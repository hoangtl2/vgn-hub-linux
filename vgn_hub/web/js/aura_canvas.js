(() => {
  "use strict";
  const app = window.VgnApp;
  const tau = Math.PI * 2;
  const tiers = {
    basic:   { span: .65, speed: .55, count: 28, shimmer: 1, colors: ["#38bdf8", "#67e8f9", "#e0faff", "#e0faff"] },
    supreme: { span: .80, speed: 1, count: 42, shimmer: 1, colors: ["#ff1744", "#ff4d6d", "#fff0f4", "#fff0f4"] },
    apex:    { span: .92, speed: 1.6, count: 56, shimmer: 2, colors: ["#ff1744", "#ff335c", "#ffffff", "#ffd6de"] },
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
      offset: Math.random() * 2 - 1, seed: Math.random(), rate: .7 + Math.random(),
    }));
    let width, height, dpr, frame = null, last = null;
    let time = 0, shine = 0, burst = 1;
    let x = 0, y = 0, aimX = 0, aimY = 0;
    const live = { ...target, rgb: [...target.rgb] };

    function draw(dt) {
      const blend = motion.matches ? 1 : 1 - Math.exp(-8 * dt);
      for (const key of ["span", "speed", "count", "shimmer"]) {
        live[key] += (target[key] - live[key]) * blend;
      }
      const colors = [];
      for (let i = 0; i < live.rgb.length; i += 3) {
        const channels = [];
        for (let j = i; j < i + 3; j++) {
          live.rgb[j] += (target.rgb[j] - live.rgb[j]) * blend;
          channels.push(Math.round(live.rgb[j]));
        }
        colors.push("rgb(" + channels.join(",") + ")");
      }
      const [aura, metal, core, silver] = colors;
      time += dt * live.speed;
      shine += dt * live.shimmer;
      x += (aimX - x) * blend;
      y += (aimY - y) * blend;
      const w = width * live.span / 2;
      const h = height * .41;
      const power = live.speed;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);
      ctx.globalCompositeOperation = "lighter";
      ctx.lineCap = "round";
      ctx.translate(width / 2 + x, height / 2 + y);

      function stroke(color, size, alpha) {
        ctx.strokeStyle = color;
        ctx.lineWidth = size;
        ctx.globalAlpha = alpha;
        ctx.stroke();
      }
      function filament(strength) {
        stroke(aura, 18, .045 * strength);
        stroke(aura, 9, .1 * strength);
        stroke(metal, 3, .34 * strength);
        stroke(core, .9, .72 * strength);
      }

      for (const side of [-1, 1]) {
        ctx.save();
        ctx.scale(side, 1);
        for (const upper of [true, false]) {
          const span = upper ? w : w * .85;
          const lift = h * (upper ? -1 : .87) * (.93 + .04 * Math.sin(time * 2));
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.bezierCurveTo(.26*span, .05*lift, .57*span, 1.15*lift, span, lift);
          ctx.bezierCurveTo(.86*span, .45*lift, .51*span, .16*lift, 0, 0);
          filament(.62 + .32 * power);

          // Carry the specular band along the silk without changing its phase on upgrades.
          const gleam = ctx.createLinearGradient(0, 0, span, 0);
          const peak = .5 + .38 * Math.sin(shine * 2.4 + (upper ? 0 : 1.8));
          gleam.addColorStop(0, aura);
          gleam.addColorStop(peak - .11, metal);
          gleam.addColorStop(peak, core);
          gleam.addColorStop(peak + .11, metal);
          gleam.addColorStop(1, aura);
          for (let strand = 0; strand < 4; strand++) {
            ctx.beginPath();
            ctx.moveTo(0, 0);
            for (let i = 1; i <= 56; i++) {
              const u = i / 56;
              const wave = Math.sin(9*u - time*2 + strand*.53);
              const bow = Math.sin(Math.PI*u) * (.14*wave + .065*(strand-1.5));
              ctx.lineTo(span*u, lift*(u*u + bow));
            }
            stroke(gleam, 4, .09 * power);
            stroke(gleam, 1, .46 + .26 * power);
          }
        }
        ctx.restore();
      }

      const radius = Math.min(h, w * .65);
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
      stroke(flare, 1.2, .42 + .17 * Math.sin(shine*4));
      ctx.restore();

      sparks.forEach(({ offset, seed, rate }, i) => {
        if (i >= live.count) return;
        const u = (seed + time*.16*rate) % 1;
        const sx = offset*w + 6*Math.sin(time + i);
        const sy = (1 - 2*u)*h;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + offset*power, sy - rate*power*3);
        stroke(i % 3 ? metal : core, rate, Math.sin(Math.PI*u)*Math.min(1, live.count-i));
      });

      if (burst < 1) {
        const r = radius*.56 + (w-radius*.56)*(1-(1-burst)**3);
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, tau);
        filament(1-burst);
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
      if (motion.matches) return;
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

  Object.assign(app, { heroTier, mountHeroAura, syncHeroAura, unmountHeroAura });
})();
