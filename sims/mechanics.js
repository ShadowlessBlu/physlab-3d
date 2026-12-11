/* PhysLab 3D — Mechanics pack
   Motion graphs, vectors, Newton's laws, inclined plane, circular motion,
   roller-coaster energy, momentum, moments, rolling race, pulleys. */
(window.PHYSLAB_SIMS = window.PHYSLAB_SIMS || []).push(function (L) {
  const { THREE, DEG, clamp, f, C, std, metal, clearGroup, cylBetween, rod, makeLabel, Trail, Arrow, drawGrid } = L;
  const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
  const G = 9.81;

  // Right-angled wedge whose slope runs down towards +x. Top corner at (-w/2, h), bottom at (+w/2, 0).
  function wedge(theta, len, depth, color) {
    const w = len * Math.cos(theta), h = len * Math.sin(theta), sh = new THREE.Shape();
    sh.moveTo(0, 0); sh.lineTo(w, 0); sh.lineTo(0, h); sh.closePath();
    const g = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: false });
    g.translate(-w / 2, 0, -depth / 2);
    const m = new THREE.Mesh(g, std(color, { roughness: 0.8 }));
    m.castShadow = m.receiveShadow = true;
    return m;
  }
  // Static / kinetic friction along one axis. Fd = driving force (+ direction), N = normal force.
  function frictionStep(v, Fd, m, us, uk, N, dt) {
    uk = Math.min(uk, us);
    if (Math.abs(v) < 1e-6) {
      if (Math.abs(Fd) <= us * N) return { v: 0, a: 0, fr: -Fd, moving: false };
      const fr = -Math.sign(Fd) * uk * N, a = (Fd + fr) / m;
      return { v: a * dt, a, fr, moving: true };
    }
    const fr = -Math.sign(v) * uk * N, a = (Fd + fr) / m;
    const nv = v + a * dt;
    if (Math.sign(nv) !== Math.sign(v)) {
      if (Math.abs(Fd) <= us * N) return { v: 0, a: 0, fr: -Fd, moving: false };
      return { v: 0, a, fr, moving: true };
    }
    return { v: nv, a, fr, moving: true };
  }
  const at = (m, x, y, z) => { m.position.set(x, y, z); return m; };
  const box = (w, h, d, color, extra) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), std(color, extra)); m.castShadow = m.receiveShadow = true; return m; };

  /* ---------------------------------------------------------------
     1. Motion graphs
     --------------------------------------------------------------- */
  const motion = {
    id: 'motion', cat: 'Mechanics', order: 10, name: 'Motion Graphs', tag: 'Kinematics', color: '#4cc9f0',
    keywords: 'displacement velocity acceleration speed time graph equations of motion ticker tape suvat',
    blurb: 'Drive a car along a straight road and watch its displacement, velocity and acceleration graphs build up live.',
    env: 'lab', dt: 1 / 240,
    camera: { pos: [0, 6, 15], target: [0, 0.5, 0] },
    chart: { title: 'Motion graphs', series: [{ name: 's (m)', color: C.ke }, { name: 'v (m/s)', color: C.a }, { name: 'a (m/s²)', color: C.pe }] },
    params: [
      { key: 'mode', type: 'select', label: 'Journey', value: 'trip', options: [['trip', 'Start, cruise, stop'], ['uniform', 'Constant acceleration']] },
      { key: 'acc', label: 'Acceleration / braking', min: 0.5, max: 4, step: 0.1, value: 2, unit: 'm/s²', show: P => P.mode === 'trip' },
      { key: 'vmax', label: 'Cruising speed', min: 2, max: 15, step: 0.5, value: 8, unit: 'm/s', show: P => P.mode === 'trip' },
      { key: 'cruise', label: 'Cruising time', min: 0, max: 8, step: 0.5, value: 3, unit: 's', show: P => P.mode === 'trip' },
      { key: 'u', label: 'Initial velocity u', min: -5, max: 10, step: 0.5, value: 0, unit: 'm/s', show: P => P.mode === 'uniform' },
      { key: 'a', label: 'Acceleration a', min: -3, max: 3, step: 0.1, value: 1, unit: 'm/s²', show: P => P.mode === 'uniform' },
    ],
    theory: `
      <p>The red dots behind the car are dropped once every second, like a ticker-tape timer. Wide gaps mean high speed.</p>
      <p>Equations of uniformly accelerated motion:</p>
      <span class="eq">v = u + a·t<br>s = u·t + ½·a·t²<br>v² = u² + 2·a·s</span>
      <p>On a <b>velocity–time graph</b>, the gradient is the acceleration and the area underneath is the displacement. On a <b>displacement–time graph</b>, the gradient is the velocity.</p>
      <p>For "start, cruise, stop", the v–t graph is a trapezium. Its area is the total distance.</p>`,
    create(root, P) {
      const S = 0.25, X0 = -10;
      root.add(at(box(26, 0.04, 2.2, 0x2b3245, { roughness: 0.9 }), 0, 0.02, 0));
      for (let x = -12.5; x < 12.5; x += 1) root.add(at(box(0.45, 0.01, 0.06, 0xe9ecef), x + 0.25, 0.045, 0));
      for (let d = -10; d <= 90; d += 10) {
        const tick = box(0.04, 0.02, 0.5, 0x8fa3c8); tick.position.set(X0 + d * S, 0.05, 1.25); root.add(tick);
        const lab = makeLabel(`${d} m`, 0.36, '#8fa3c8'); lab.position.set(X0 + d * S, 0.3, 1.65); root.add(lab);
      }
      const car = new THREE.Group(); root.add(car);
      car.add(at(box(1.3, 0.35, 0.7, 0x4cc9f0), 0, 0.36, 0));
      car.add(at(box(0.7, 0.3, 0.62, 0x1d3557), -0.1, 0.68, 0));
      const wheels = [];
      for (const [x, z] of [[-0.42, 0.36], [0.42, 0.36], [-0.42, -0.36], [0.42, -0.36]]) {
        const g = new THREE.CylinderGeometry(0.17, 0.17, 0.12, 18); g.rotateX(Math.PI / 2);
        const w = new THREE.Mesh(g, std(0x222222)); w.position.set(x, 0.17, z); w.castShadow = true;
        w.add(box(0.3, 0.04, 0.13, 0x9aa5b8));
        car.add(w); wheels.push(w);
      }
      const dots = new THREE.Group(); root.add(dots);
      const vArrow = new Arrow(0x80ed99, root, { label: 'v' }), aArrow = new Arrow(0xf8961e, root, { label: 'a' });
      let s, v, a, t, dist, nextDot, ended;
      const t1 = () => P.vmax / P.acc;
      const accel = () => {
        if (P.mode === 'uniform') return ended ? 0 : P.a;
        if (t < t1()) return P.acc;
        if (t < t1() + P.cruise) return 0;
        if (t < 2 * t1() + P.cruise) return -P.acc;
        return 0;
      };
      return {
        reset() {
          clearGroup(dots); t = 0; dist = 0; nextDot = 0; ended = false; s = 0; a = 0;
          v = P.mode === 'uniform' ? P.u : 0;
          this.render();
        },
        step(dt) {
          if (nextDot <= t + 1e-9) {
            const d = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.02, 14), new THREE.MeshBasicMaterial({ color: 0xff6b6b }));
            d.position.set(X0 + s * S, 0.06, -0.75); dots.add(d); nextDot += 1;
          }
          a = accel();
          v += a * dt;
          if (P.mode === 'trip') { v = Math.max(v, 0); if (t >= 2 * t1() + P.cruise) v = 0; }
          s += v * dt; dist += Math.abs(v) * dt; t += dt;
          if (s > 90 || s < -10) { s = clamp(s, -10, 90); v = 0; a = 0; ended = true; }
        },
        render() {
          const x = X0 + s * S;
          car.position.set(x, 0, 0);
          wheels.forEach(w => (w.rotation.z = -s * S / 0.17));
          vArrow.set(V(x, 1.15, 0), V(v * 0.25, 0, 0));
          aArrow.set(V(x, 1.5, 0), V(a * 0.5, 0, 0));
        },
        chartValues() { return [s, v, a]; },
        readouts() {
          const out = [
            ['Time t', f(t) + ' s'],
            ['Displacement s', f(s) + ' m'],
            ['Velocity v', f(v) + ' m/s'],
            ['Acceleration a', f(a) + ' m/s²'],
            ['Distance travelled', f(dist) + ' m'],
            ['Average velocity s/t', t > 0 ? f(s / t) + ' m/s' : '—'],
          ];
          if (P.mode === 'uniform') {
            out.push(['v = u + at (formula)', ended ? 'end of road' : f(P.u + P.a * t) + ' m/s']);
            out.push(['s = ut + ½at² (formula)', ended ? 'end of road' : f(P.u * t + 0.5 * P.a * t * t) + ' m']);
          } else {
            out.push(['Trapezium area (total distance)', f(P.vmax * (t1() + P.cruise)) + ' m']);
          }
          return out;
        },
      };
    },
  };

  /* ---------------------------------------------------------------
     2. Vectors & resolving forces
     --------------------------------------------------------------- */
  const vectors = {
    id: 'vectors', cat: 'Mechanics', order: 12, name: 'Vectors & Forces', tag: 'Vectors', color: '#ffd166',
    keywords: 'resultant components resolving equilibrant parallelogram triangle of forces scalar',
    blurb: 'Pull a puck with up to three forces. See each force split into components and how they add to a resultant.',
    env: 'lab', dt: 1 / 240,
    camera: { pos: [0, 14, 9], target: [0, 0, 0] },
    chart: { title: 'Speed of the puck', series: [{ name: 'Speed (m/s)', color: C.a }] },
    params: [
      { key: 'F1', label: 'Force F₁', min: 0, max: 20, step: 0.5, value: 10, unit: 'N', live: true },
      { key: 'a1', label: 'Direction of F₁', min: 0, max: 360, step: 5, value: 30, unit: '°', live: true },
      { key: 'F2', label: 'Force F₂', min: 0, max: 20, step: 0.5, value: 8, unit: 'N', live: true },
      { key: 'a2', label: 'Direction of F₂', min: 0, max: 360, step: 5, value: 150, unit: '°', live: true },
      { key: 'F3', label: 'Force F₃', min: 0, max: 20, step: 0.5, value: 0, unit: 'N', live: true },
      { key: 'a3', label: 'Direction of F₃', min: 0, max: 360, step: 5, value: 270, unit: '°', live: true },
      { key: 'm', label: 'Mass of puck', min: 0.5, max: 5, step: 0.1, value: 1, unit: 'kg', live: true },
      { key: 'comps', type: 'check', label: 'Show x and y components', value: true, live: true },
      { key: 'equil', type: 'check', label: 'Show equilibrant (cancels the resultant)', value: false, live: true },
      { key: 'move', type: 'check', label: 'Let the puck move (frictionless ice)', value: false, live: true },
    ],
    theory: `
      <p>A vector has size and direction. Any force can be split (<b>resolved</b>) into two perpendicular components:</p>
      <span class="eq">Fx = F·cosθ &nbsp;&nbsp; Fy = F·sinθ</span>
      <p>Add the components to get the <b>resultant</b>:</p>
      <span class="eq">R = √(ΣFx² + ΣFy²) &nbsp;&nbsp; tanα = ΣFy / ΣFx</span>
      <p>The <b>equilibrant</b> has the same size as R but points the opposite way. Add it and the puck stays balanced (in equilibrium).</p>
      <p>Angles are measured anticlockwise from the +x axis, seen from above.</p>`,
    create(root, P) {
      const SC = 0.15, COLORS = [0x4cc9f0, 0xf8961e, 0x80ed99];
      const puck = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.18, 32), std(0xe9ecef)); puck.castShadow = true; root.add(puck);
      const axX = box(12, 0.02, 0.03, 0x55658a); axX.position.y = 0.01; root.add(axX);
      const axY = box(0.03, 0.02, 12, 0x55658a); axY.position.y = 0.01; root.add(axY);
      const lx = makeLabel('+x', 0.45, '#8fa3c8'); lx.position.set(6.3, 0.3, 0); root.add(lx);
      const ly = makeLabel('+y', 0.45, '#8fa3c8'); ly.position.set(0, 0.3, -6.3); root.add(ly);
      const arrows = COLORS.map((c, i) => new Arrow(c, root, { label: `F${'₁₂₃'[i]}` }));
      const cx = COLORS.map(c => new Arrow(c, root, { radius: 0.022, opacity: 0.45 }));
      const cy = COLORS.map(c => new Arrow(c, root, { radius: 0.022, opacity: 0.45 }));
      const R = new Arrow(0xffd166, root, { radius: 0.07, label: 'R' });
      const E = new Arrow(0x9aa5b8, root, { radius: 0.05, label: 'E' });
      const pos = V(), vel = V();
      const forces = () => [[P.F1, P.a1], [P.F2, P.a2], [P.F3, P.a3]].map(([F, a]) => ({ F, a, x: F * Math.cos(a * DEG), y: F * Math.sin(a * DEG) }));
      const sum = () => forces().reduce((s, q) => ({ x: s.x + q.x, y: s.y + q.y }), { x: 0, y: 0 });
      return {
        reset() { pos.set(0, 0, 0); vel.set(0, 0, 0); this.render(); },
        onParam(k) { if (k === 'move' && !P.move) this.reset(); },
        step(dt) {
          if (!P.move) return;
          const r = sum();
          vel.x += r.x / P.m * dt; vel.z += -r.y / P.m * dt;
          pos.addScaledVector(vel, dt);
          if (pos.length() > 13) { pos.set(0, 0, 0); vel.set(0, 0, 0); }
        },
        render() {
          puck.position.set(pos.x, 0.09, pos.z);
          const o = V(pos.x, 0.22, pos.z);
          forces().forEach((q, i) => {
            arrows[i].set(o, V(q.x * SC, 0, -q.y * SC));
            if (P.comps) { cx[i].set(o, V(q.x * SC, 0, 0)); cy[i].set(o, V(0, 0, -q.y * SC)); }
            else { cx[i].hide(); cy[i].hide(); }
          });
          const r = sum();
          R.set(o, V(r.x * SC, 0, -r.y * SC));
          if (P.equil) E.set(o, V(-r.x * SC, 0, r.y * SC)); else E.hide();
        },
        chartValues() { return [vel.length()]; },
        readouts() {
          const fs = forces(), r = sum(), mag = Math.hypot(r.x, r.y);
          const ang = ((Math.atan2(r.y, r.x) / DEG) + 360) % 360;
          const out = fs.map((q, i) => [`F${'₁₂₃'[i]} components (x, y)`, q.F ? `(${f(q.x, 1)}, ${f(q.y, 1)}) N` : '—']);
          return out.concat([
            ['ΣFx', f(r.x) + ' N'], ['ΣFy', f(r.y) + ' N'],
            ['Resultant R', f(mag) + ' N'],
            ['Direction of R', mag > 1e-6 ? f(ang, 1) + '°' : '—'],
            ['Equilibrant', mag > 1e-6 ? `${f(mag)} N at ${f((ang + 180) % 360, 1)}°` : 'already balanced'],
            ['Acceleration R/m', f(mag / P.m) + ' m/s²'],
          ]);
        },
      };
    },
  };

  /* ---------------------------------------------------------------
     3. Newton's laws: crate with friction, person in a lift
     --------------------------------------------------------------- */
  const newton = {
    id: 'newton', cat: 'Mechanics', order: 14, name: "Newton's Laws", tag: 'Forces & Dynamics', color: '#80ed99',
    keywords: 'inertia F=ma action reaction free body diagram friction apparent weight lift elevator scale',
    blurb: 'Push a crate against friction, or ride a lift on a bathroom scale. Every force is drawn live.',
    env: 'lab', dt: 1 / 1000,
    camera: P => (P.mode === 'lift' ? { pos: [8, 8, 16], target: [0, 6.5, 0] } : { pos: [0, 4, 10], target: [0, 1, 0] }),
    chart: {
      title: 'Forces & motion',
      series: P => (P.mode === 'lift'
        ? [{ name: 'Scale reading (N)', color: C.ke }, { name: 'True weight mg (N)', color: C.pe }]
        : [{ name: 'Velocity (m/s)', color: C.a }, { name: 'Net force (N)', color: C.pe }]),
    },
    params: [
      { key: 'mode', type: 'select', label: 'Experiment', value: 'crate', options: [['crate', 'Crate & friction'], ['lift', 'Person in a lift']] },
      { key: 'F', label: 'Applied force F', min: -60, max: 60, step: 1, value: 25, unit: 'N', live: true, show: P => P.mode === 'crate' },
      { key: 'm', label: 'Crate mass', min: 1, max: 10, step: 0.5, value: 5, unit: 'kg', show: P => P.mode === 'crate' },
      { key: 'us', label: 'Static friction μs', min: 0, max: 1, step: 0.01, value: 0.4, live: true, show: P => P.mode === 'crate' },
      { key: 'uk', label: 'Kinetic friction μk', min: 0, max: 1, step: 0.01, value: 0.3, live: true, show: P => P.mode === 'crate' },
      { key: 'v0', label: 'Starting velocity', min: -5, max: 5, step: 0.1, value: 0, unit: 'm/s', show: P => P.mode === 'crate' },
      { key: 'pm', label: 'Person mass', min: 30, max: 100, step: 1, value: 60, unit: 'kg', show: P => P.mode === 'lift' },
      { key: 'A', label: 'Lift acceleration', min: 0.5, max: 3, step: 0.1, value: 2, unit: 'm/s²', show: P => P.mode === 'lift' },
    ],
    theory: `
      <p><b>1st law:</b> with no resultant force, an object stays at rest or keeps moving at constant velocity (inertia). Set F = 0 with no friction and a starting velocity to see it.</p>
      <p><b>2nd law:</b> resultant force = mass × acceleration.</p>
      <span class="eq">F − f = m·a</span>
      <p><b>3rd law:</b> forces come in equal and opposite pairs. The crate pushes down on the floor and the floor pushes back up (R).</p>
      <p>Friction holds the crate still until F is bigger than <b>μs·R</b>. Once it slides, friction drops to <b>μk·R</b>.</p>
      <p><b>In a lift</b>, the scale shows the normal reaction, not your weight:</p>
      <span class="eq">R = m(g + a)</span>
      <p>You feel heavier when the lift accelerates upward (or slows while going down), and lighter in the opposite case.</p>`,
    create(root, P) {
      const dyn = new THREE.Group(); root.add(dyn);
      let x, v, a, fr, moving, t, y, vy, ay, crate, cabin, W, N, Fa, Fr, person;
      // [duration, acceleration sign, lift parked?]: up trip, pause at the top, down trip
      const PHASES = [[1, 0, true], [1.5, 1], [1.5, 0], [1.5, -1], [1.5, 0, true], [1.5, -1], [1.5, 0], [1.5, 1], [1, 0, true]];
      const CYCLE = PHASES.reduce((s, p) => s + p[0], 0);
      const phaseAt = tt => {
        let tc = tt % CYCLE;
        for (const ph of PHASES) { if (tc < ph[0]) return ph; tc -= ph[0]; }
        return PHASES[PHASES.length - 1];
      };
      const liftAcc = tt => phaseAt(tt)[1] * P.A;
      const restPhase = tt => !!phaseAt(tt)[2];
      return {
        reset() {
          clearGroup(dyn); t = 0; a = 0; fr = 0; moving = false;
          W = new Arrow(0xff6b6b, dyn, { label: 'W' }); N = new Arrow(0x4cc9f0, dyn, { label: 'R' });
          if (P.mode === 'crate') {
            crate = box(1.2, 1.2, 1.2, 0xb08968, { roughness: 0.85 }); dyn.add(crate);
            for (let i = -12; i <= 12; i += 2) { const s = box(0.05, 0.01, 1.6, 0x55658a); s.position.set(i, 0.005, 0); dyn.add(s); }
            Fa = new Arrow(0x80ed99, dyn, { label: 'F' }); Fr = new Arrow(0xf8961e, dyn, { label: 'f' });
            x = 0; v = P.v0;
          } else {
            for (const [px, pz] of [[-1.4, -1.4], [1.4, -1.4], [-1.4, 1.4], [1.4, 1.4]]) {
              const post = box(0.12, 16, 0.12, 0x3d4a66); post.position.set(px, 8, pz); dyn.add(post);
            }
            cabin = new THREE.Group(); dyn.add(cabin);
            cabin.add(box(2.5, 0.15, 2.5, 0x6c757d));
            const roof = box(2.5, 0.1, 2.5, 0x6c757d); roof.position.y = 2.6; cabin.add(roof);
            const back = new THREE.Mesh(new THREE.BoxGeometry(2.5, 2.5, 0.05), std(0x8ecae6, { transparent: true, opacity: 0.25 }));
            back.position.set(0, 1.3, -1.22); cabin.add(back);
            const scale = box(0.7, 0.1, 0.6, 0xe9ecef); scale.position.y = 0.13; cabin.add(scale);
            person = new THREE.Group(); person.position.y = 0.18; cabin.add(person);
            const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.9, 6, 14), std(0x4361ee)); body.position.y = 0.7; body.castShadow = true; person.add(body);
            const head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 20, 14), std(0xf4a261)); head.position.y = 1.42; head.castShadow = true; person.add(head);
            y = 0.3; vy = 0; ay = 0;
          }
          this.render();
        },
        step(dt) {
          t += dt;
          if (P.mode === 'crate') {
            const r = frictionStep(v, P.F, P.m, P.us, P.uk, P.m * G, dt);
            v = r.v; a = r.a; fr = r.fr; moving = r.moving;
            x += v * dt;
            if (x > 12) x -= 24; else if (x < -12) x += 24;
          } else {
            ay = liftAcc(t); vy += ay * dt;
            if (restPhase(t)) { vy = 0; }
            y += vy * dt;
            if ((t % CYCLE) < dt * 2) { y = 0.3; vy = 0; }
          }
        },
        render() {
          if (P.mode === 'crate') {
            const sc = 0.03, c = V(x, 0.6, 0);
            crate.position.copy(c);
            W.set(c, V(0, -P.m * G * sc, 0));
            N.set(V(x, 1.2, 0), V(0, P.m * G * sc, 0));
            Fa.set(V(x - Math.sign(P.F) * 0.6, 0.6, 0.35).add(V(0, 0, 0)), V(P.F * sc, 0, 0));
            Fr.set(V(x, 0.05, 0.62), V(fr * sc, 0, 0));
          } else {
            cabin.position.y = y;
            const sc = 0.0028, base = V(0.55, y + 0.25, 0.3), top = V(0.55, y + 1.0, 0.3);
            const R = P.pm * (G + ay);
            W.set(top, V(0, -P.pm * G * sc, 0));
            N.set(base, V(0, R * sc, 0));
          }
        },
        chartValues() {
          return P.mode === 'crate' ? [v, P.F + fr] : [P.pm * (G + ay), P.pm * G];
        },
        readouts() {
          if (P.mode === 'crate') {
            const Rn = P.m * G, net = P.F + fr;
            return [
              ['Weight W = mg', f(Rn, 1) + ' N'],
              ['Normal reaction R', f(Rn, 1) + ' N'],
              ['Max static friction μs·R', f(P.us * Rn, 1) + ' N'],
              ['Friction now', `${f(Math.abs(fr), 1)} N (${moving ? 'kinetic' : 'static'})`],
              ['Resultant force', f(net, 2) + ' N'],
              ['Acceleration a = F/m', f(net / P.m, 2) + ' m/s²'],
              ['Velocity', f(v, 2) + ' m/s'],
              ['State', Math.abs(net) < 1e-6 ? (Math.abs(v) > 1e-6 ? '1st law: constant velocity' : 'Balanced: at rest') : '2nd law: accelerating'],
            ];
          }
          const R = P.pm * (G + ay);
          return [
            ['Lift acceleration', f(ay, 2) + ' m/s² ' + (ay > 0 ? '(up)' : ay < 0 ? '(down)' : '')],
            ['Lift velocity', f(vy, 2) + ' m/s'],
            ['True weight mg', f(P.pm * G, 0) + ' N'],
            ['Scale reading R = m(g+a)', f(R, 0) + ' N'],
            ['Scale shows (in kg)', f(R / G, 1) + ' kg'],
            ['You feel', ay > 0 ? 'heavier' : ay < 0 ? 'lighter' : 'normal'],
          ];
        },
      };
    },
  };

  /* ---------------------------------------------------------------
     4. Inclined plane with friction
     --------------------------------------------------------------- */
  const incline = {
    id: 'incline', cat: 'Mechanics', order: 16, name: 'Inclined Plane', tag: 'Forces & Friction', color: '#e76f51',
    keywords: 'slope ramp friction angle of repose components normal reaction coefficient',
    blurb: 'A block on a ramp. Tilt it, change the friction and see when, and how fast, it slides.',
    env: 'lab', dt: 1 / 1000,
    camera: { pos: [3, 4.5, 11], target: [0, 2, 0] },
    chart: { title: 'Motion down the slope', series: [{ name: 'Speed (m/s)', color: C.a }, { name: 'Distance (m)', color: C.ke }] },
    params: [
      { key: 'theta', label: 'Ramp angle θ', min: 5, max: 60, step: 1, value: 30, unit: '°' },
      { key: 'm', label: 'Block mass', min: 0.5, max: 10, step: 0.5, value: 2, unit: 'kg' },
      { key: 'us', label: 'Static friction μs', min: 0, max: 1, step: 0.01, value: 0.4 },
      { key: 'uk', label: 'Kinetic friction μk', min: 0, max: 1, step: 0.01, value: 0.3 },
      { key: 'v0', label: 'Push up the slope', min: 0, max: 8, step: 0.1, value: 0, unit: 'm/s' },
      { key: 'comps', type: 'check', label: 'Show weight components', value: true, live: true },
    ],
    theory: `
      <p>The weight <b>mg</b> splits into two components:</p>
      <span class="eq">along the slope: mg·sinθ<br>into the slope: mg·cosθ = R</span>
      <p>The block slides only if mg·sinθ is bigger than the maximum static friction μs·R. That happens above the <b>angle of repose</b>:</p>
      <span class="eq">tanθ = μs</span>
      <p>While sliding down:</p>
      <span class="eq">a = g(sinθ − μk·cosθ)</span>
      <p>Mass cancels out, so heavy and light blocks slide the same way. Give the block a push up the slope: friction then acts downhill, so it slows quickly.</p>`,
    create(root, P) {
      const LEN = 8, HALF = 0.25;
      const dyn = new THREE.Group(); root.add(dyn);
      const block = box(0.8, 2 * HALF, 0.8, 0xe76f51); root.add(block);
      const W = new Arrow(0xff6b6b, root, { label: 'mg' }), N = new Arrow(0x4cc9f0, root, { label: 'R' }), Fr = new Arrow(0xf8961e, root, { label: 'f' });
      const Wp = new Arrow(0xff6b6b, root, { radius: 0.022, opacity: 0.5, label: 'mg sinθ' });
      const Wn = new Arrow(0xff6b6b, root, { radius: 0.022, opacity: 0.5, label: 'mg cosθ' });
      let th, s, v, a, fr, t, done, vEnd, w, h;
      const down = () => V(Math.cos(th), -Math.sin(th), 0), nrm = () => V(Math.sin(th), Math.cos(th), 0);
      const surf = ss => V(-w / 2 + ss * Math.cos(th), h - ss * Math.sin(th), 0);
      return {
        reset() {
          clearGroup(dyn); th = P.theta * DEG; w = LEN * Math.cos(th); h = LEN * Math.sin(th);
          dyn.add(wedge(th, LEN, 2.4, 0x3d4a66));
          s = P.v0 > 0 ? LEN * 0.7 : 0.45; v = -P.v0; a = 0; fr = 0; t = 0; done = ''; vEnd = null;
          this.render();
        },
        step(dt) {
          if (done) return;
          const Nf = P.m * G * Math.cos(th), Fd = P.m * G * Math.sin(th);
          const r = frictionStep(v, Fd, P.m, P.us, P.uk, Nf, dt);
          v = r.v; a = r.a; fr = r.fr;
          s += v * dt; t += dt;
          if (s >= LEN - 0.45) { s = LEN - 0.45; vEnd = v; v = 0; done = 'Reached the bottom'; }
          if (s < 0.45) { s = 0.45; v = 0; done = 'Reached the top'; }
        },
        render() {
          const sc = 2.2 / (P.m * G), c = surf(s).addScaledVector(nrm(), HALF);
          block.position.copy(c); block.rotation.z = -th;
          W.set(c, V(0, -P.m * G * sc, 0));
          N.set(c, nrm().multiplyScalar(P.m * G * Math.cos(th) * sc));
          Fr.set(surf(s).addScaledVector(nrm(), 0.03).add(V(0, 0, 0.42)), down().multiplyScalar(fr * sc));
          if (P.comps) {
            Wp.set(c.clone().add(V(0, 0, 0.45)), down().multiplyScalar(P.m * G * Math.sin(th) * sc));
            Wn.set(c.clone().add(V(0, 0, 0.45)), nrm().multiplyScalar(-P.m * G * Math.cos(th) * sc));
          } else { Wp.hide(); Wn.hide(); }
        },
        chartValues() { return [Math.abs(v), s - 0.45]; },
        readouts() {
          const Nf = P.m * G * Math.cos(th);
          return [
            ['mg sinθ (down the slope)', f(P.m * G * Math.sin(th)) + ' N'],
            ['Normal reaction R = mg cosθ', f(Nf) + ' N'],
            ['Max static friction μs·R', f(P.us * Nf) + ' N'],
            ['Angle of repose tan⁻¹(μs)', f(Math.atan(P.us) / DEG, 1) + '°'],
            ['Friction now', f(Math.abs(fr)) + ' N'],
            ['Acceleration (down slope +)', f(a) + ' m/s²'],
            ['Speed', f(Math.abs(vEnd ?? v)) + ' m/s'],
            ['Time', f(t) + ' s'],
            ['Status', done || (Math.abs(v) < 1e-6 ? 'Held by static friction' : 'Sliding')],
          ];
        },
      };
    },
  };

  /* ---------------------------------------------------------------
     5. Circular motion
     --------------------------------------------------------------- */
  const circular = {
    id: 'circular', cat: 'Mechanics', order: 20, name: 'Circular Motion', tag: 'Centripetal Force', color: '#f8961e',
    keywords: 'centripetal acceleration angular velocity period frequency tension vertical circle loop',
    blurb: 'Whirl a ball on a string. Cut the string, or swing it in a vertical loop to see when it goes slack.',
    env: 'lab', dt: 1 / 2000,
    camera: { pos: [0, 7, 10], target: [0, 2.8, 0] },
    chart: {
      title: 'Speed & force',
      series: P => [{ name: 'Speed (m/s)', color: C.a }, { name: P.mode === 'vertical' ? 'Tension (N)' : 'Centripetal force (N)', color: C.pe }],
    },
    params: [
      { key: 'mode', type: 'select', label: 'Circle', value: 'horizontal', options: [['horizontal', 'Horizontal (on a table)'], ['vertical', 'Vertical loop']] },
      { key: 'r', label: 'Radius', min: 1, max: 4, step: 0.1, value: 2.5, unit: 'm' },
      { key: 'v', label: 'Speed', min: 1, max: 10, step: 0.1, value: 5, unit: 'm/s', show: P => P.mode === 'horizontal' },
      { key: 'v0', label: 'Speed at the bottom', min: 3, max: 15, step: 0.1, value: 11.5, unit: 'm/s', show: P => P.mode === 'vertical' },
      { key: 'm', label: 'Ball mass', min: 0.1, max: 2, step: 0.05, value: 0.5, unit: 'kg' },
      { key: 'cut', type: 'check', label: 'Cut the string!', value: false, live: true, show: P => P.mode === 'horizontal' },
    ],
    theory: `
      <p>Moving in a circle means the direction keeps changing, so the ball is always accelerating towards the centre:</p>
      <span class="eq">a = v²/r = ω²·r &nbsp;&nbsp; F = m·v²/r</span>
      <span class="eq">ω = v/r &nbsp;&nbsp; T = 2πr/v &nbsp;&nbsp; f = 1/T</span>
      <p>The string provides this <b>centripetal force</b>. Cut it and the ball flies off along the tangent, not outward (Newton's 1st law).</p>
      <p>In a <b>vertical circle</b>, the tension is smallest at the top:</p>
      <span class="eq">T_top = m·v²/r − m·g</span>
      <p>If the speed at the top is below √(g·r), the string goes slack and the ball falls. That needs a speed at the bottom of at least √(5·g·r).</p>`,
    create(root, P) {
      const dyn = new THREE.Group(); root.add(dyn);
      const PIV = V(0, 5.6, 0);
      let ball, str, vA, fA, wA, trail, phi, om, free, pos, vel, stuck, T, YB;
      return {
        reset() {
          clearGroup(dyn);
          ball = new THREE.Mesh(new THREE.SphereGeometry(0.18, 24, 16), std(0xf8961e)); ball.castShadow = true; dyn.add(ball);
          str = rod(0.015); dyn.add(str);
          trail = new Trail(1500, 0xf8961e, 0.5); dyn.add(trail.line);
          vA = new Arrow(0x80ed99, dyn, { label: 'v' }); fA = new Arrow(0xff6b6b, dyn, { label: P.mode === 'vertical' ? 'T' : 'F' });
          wA = new Arrow(0xc77dff, dyn, { label: 'mg' });
          phi = 0; om = 0; free = false; stuck = false; T = 0; pos = V(); vel = V();
          if (P.mode === 'horizontal') {
            YB = 1.25;
            const table = new THREE.Mesh(new THREE.CylinderGeometry(5, 5, 0.12, 64), std(0x3d4a66, { roughness: 0.6 }));
            table.position.y = 1; table.receiveShadow = true; dyn.add(table);
            const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.5, 1, 20), std(0x2c3650)); leg.position.y = 0.5; dyn.add(leg);
            const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.5, 12), metal()); post.position.y = 1.3; dyn.add(post);
            pos.set(P.r, YB, 0);
          } else {
            const post = box(0.2, 5.8, 0.2, 0x3d4a66); post.position.set(0, 2.9, -0.5); dyn.add(post);
            const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.6, 12), metal()); axle.rotation.x = Math.PI / 2; axle.position.copy(PIV).add(V(0, 0, -0.25)); dyn.add(axle);
            om = P.v0 / P.r;
            pos.set(PIV.x, PIV.y - P.r, 0);
          }
          this.render();
        },
        onParam(k) { if (k === 'cut' && !P.cut) this.reset(); },
        step(dt) {
          if (stuck) return;
          if (P.mode === 'horizontal') {
            if (!free) {
              if (P.cut) { free = true; vel.set(-Math.sin(phi) * P.v, 0, Math.cos(phi) * P.v); }
              else {
                phi += P.v / P.r * dt;
                pos.set(P.r * Math.cos(phi), YB, P.r * Math.sin(phi));
                vel.set(-Math.sin(phi) * P.v, 0, Math.cos(phi) * P.v);
              }
            }
            if (free) {
              if (Math.hypot(pos.x, pos.z) > 5 || pos.y < YB - 1e-6) vel.y -= G * dt;
              pos.addScaledVector(vel, dt);
              if (pos.y < 0.18) { pos.y = 0.18; vel.set(0, 0, 0); stuck = true; }
            }
          } else {
            if (!free) {
              om += -(G / P.r) * Math.sin(phi) * dt; phi += om * dt;
              pos.set(PIV.x + P.r * Math.sin(phi), PIV.y - P.r * Math.cos(phi), 0);
              vel.set(P.r * om * Math.cos(phi), P.r * om * Math.sin(phi), 0);
              T = P.m * (P.r * om * om + G * Math.cos(phi));
              if (T < 0) { free = true; T = 0; }
            } else {
              vel.y -= G * dt; pos.addScaledVector(vel, dt);
              const d = pos.clone().sub(PIV), dl = d.length();
              if (dl >= P.r) {
                const u = d.divideScalar(dl);
                vel.addScaledVector(u, -Math.max(0, vel.dot(u)));
                pos.copy(PIV).addScaledVector(u, P.r);
                phi = Math.atan2(u.x, -u.y);
                om = vel.dot(V(Math.cos(phi), Math.sin(phi), 0)) / P.r;
                free = false;
              }
              if (pos.y < 0.18) { pos.y = 0.18; stuck = true; vel.set(0, 0, 0); }
            }
          }
          trail.push(pos.x, pos.y, pos.z);
        },
        render() {
          ball.position.copy(pos);
          const centre = P.mode === 'horizontal' ? V(0, YB, 0) : PIV;
          const attached = P.mode === 'horizontal' ? !free : !free && !stuck;
          str.visible = attached; if (attached) cylBetween(str, centre, pos);
          vA.set(pos, vel.clone().multiplyScalar(0.22));
          const inward = centre.clone().sub(pos).normalize();
          if (P.mode === 'horizontal') {
            if (!free) fA.set(pos, inward.multiplyScalar(P.m * P.v * P.v / P.r * 0.15)); else fA.hide();
            wA.hide();
          } else {
            if (!free && !stuck) fA.set(pos, inward.multiplyScalar(T * 0.08)); else fA.hide();
            wA.set(pos, V(0, -P.m * G * 0.08, 0));
          }
        },
        chartValues() {
          const sp = vel.length();
          return [sp, P.mode === 'vertical' ? T : (free ? 0 : P.m * P.v * P.v / P.r)];
        },
        readouts() {
          if (P.mode === 'horizontal') {
            return [
              ['Angular velocity ω = v/r', f(P.v / P.r) + ' rad/s'],
              ['Period T = 2πr/v', f(2 * Math.PI * P.r / P.v) + ' s'],
              ['Frequency f', f(P.v / (2 * Math.PI * P.r)) + ' Hz'],
              ['Centripetal acceleration v²/r', f(P.v * P.v / P.r) + ' m/s²'],
              ['Centripetal force mv²/r', f(P.m * P.v * P.v / P.r) + ' N'],
              ['String', free ? 'cut: ball flies off along the tangent' : 'pulling towards the centre'],
            ];
          }
          const ang = ((phi / DEG) % 360 + 360) % 360;
          return [
            ['Position (0° = bottom)', f(ang, 0) + '°'],
            ['Speed', f(vel.length()) + ' m/s'],
            ['Tension', f(T) + ' N'],
            ['Min speed at top √(gr)', f(Math.sqrt(G * P.r)) + ' m/s'],
            ['Min speed at bottom √(5gr)', f(Math.sqrt(5 * G * P.r)) + ' m/s'],
            ['Status', stuck ? 'Fell to the ground' : free ? 'String slack: ball is falling' : P.v0 >= Math.sqrt(5 * G * P.r) ? 'Looping the loop' : 'Will not make the top'],
          ];
        },
      };
    },
  };

  /* ---------------------------------------------------------------
     6. Work, energy & power: roller coaster
     --------------------------------------------------------------- */
  const coaster = {
    id: 'coaster', cat: 'Mechanics', order: 30, name: 'Energy & Roller Coaster', tag: 'Work, Energy & Power', color: '#ff6b6b',
    keywords: 'kinetic potential energy conservation work done friction heat power joule',
    blurb: 'A cart rolls over hills. Watch potential energy turn into kinetic energy, and friction turn it into heat.',
    env: 'lab', dt: 1 / 1000,
    camera: { pos: [0, 8, 27], target: [0, 4, 0] },
    chart: { title: 'Energy bar chart (kJ)', custom: true },
    params: [
      { key: 'H', label: 'Starting height', min: 4, max: 12, step: 0.1, value: 10, unit: 'm' },
      { key: 'h2', label: 'Second hill height', min: 1, max: 11.5, step: 0.1, value: 7, unit: 'm' },
      { key: 'h3', label: 'Third hill height', min: 1, max: 11.5, step: 0.1, value: 4, unit: 'm' },
      { key: 'mu', label: 'Friction coefficient', min: 0, max: 0.15, step: 0.005, value: 0, live: true },
      { key: 'm', label: 'Cart mass', min: 100, max: 800, step: 10, value: 300, unit: 'kg' },
    ],
    theory: `
      <p>Energy cannot be created or destroyed, only changed from one form to another:</p>
      <span class="eq">PE = m·g·h &nbsp;&nbsp; KE = ½·m·v²</span>
      <p>With no friction, PE + KE stays constant. The cart can never climb higher than it started. Speed at the bottom of a drop of height h:</p>
      <span class="eq">v = √(2·g·h)</span>
      <p>Friction does <b>work</b> against the cart (W = F × distance). That turns mechanical energy into heat, so the total of PE + KE + heat stays constant.</p>
      <span class="eq">Power = work / time = F·v</span>`,
    create(root, P) {
      const dyn = new THREE.Group(); root.add(dyn);
      const cart = new THREE.Group(); root.add(cart);
      cart.add(at(box(1.3, 0.55, 1.0, 0xff6b6b), 0, 0.42, 0));
      cart.add(at(box(0.4, 0.4, 0.9, 0x1d3557), -0.35, 0.85, 0));
      const NS = 3000;
      let X, Y, TX, TY, Ltot, s, v, heat, t, power;
      const sample = ss => {
        const u = clamp(ss / Ltot, 0, 1) * NS, i = Math.min(Math.floor(u), NS - 1), k = u - i;
        const lerp = A => A[i] + (A[i + 1] - A[i]) * k;
        return { x: lerp(X), y: lerp(Y), tx: lerp(TX), ty: lerp(TY) };
      };
      return {
        reset() {
          clearGroup(dyn);
          const pts = [[-25, P.H + 0.4], [-21.5, P.H], [-13, 0.8], [-5, P.h2], [3, 0.8], [11, P.h3], [17, 0.8], [22, 6.5], [25, 15]];
          const curve = new THREE.CatmullRomCurve3(pts.map(([x, y]) => V(x, y, 0)), false, 'centripetal');
          Ltot = curve.getLength();
          X = new Float32Array(NS + 1); Y = new Float32Array(NS + 1); TX = new Float32Array(NS + 1); TY = new Float32Array(NS + 1);
          let iStart = 0, best = 1e9;
          for (let i = 0; i <= NS; i++) {
            const p = curve.getPointAt(i / NS), tg = curve.getTangentAt(i / NS);
            X[i] = p.x; Y[i] = p.y; TX[i] = tg.x; TY[i] = tg.y;
            if (Math.abs(p.x + 21.5) < best) { best = Math.abs(p.x + 21.5); iStart = i; }
          }
          for (const z of [-0.45, 0.45]) {
            const c = new THREE.CatmullRomCurve3(pts.map(([x, y]) => V(x, y, z)), false, 'centripetal');
            const rail = new THREE.Mesh(new THREE.TubeGeometry(c, 600, 0.06, 8), metal()); rail.castShadow = true; dyn.add(rail);
          }
          for (let i = 0; i <= NS; i += 40) {
            const tie = box(0.12, 0.06, 1.1, 0x6c4f3d); tie.position.set(X[i], Y[i] - 0.05, 0);
            tie.rotation.z = Math.atan2(TY[i], TX[i]); dyn.add(tie);
            if (i % 120 === 0 && Y[i] > 0.3) {
              const sup = box(0.1, Y[i], 0.1, 0x3d4a66); sup.position.set(X[i], Y[i] / 2 - 0.05, -0.55); dyn.add(sup);
            }
          }
          s = iStart / NS * Ltot; v = 0.3; heat = 0; t = 0; power = 0;
          this.render();
        },
        step(dt) {
          const q = sample(s), Nn = G * Math.abs(q.tx);
          let a = -G * q.ty;
          if (Math.abs(v) < 1e-3 && Math.abs(a) <= P.mu * Nn) { v = 0; power = 0; t += dt; return; }
          const fa = P.mu * Nn * (Math.abs(v) > 1e-4 ? Math.sign(v) : Math.sign(-a));
          a -= fa;
          v += a * dt;
          power = P.m * Math.abs(fa * v);
          heat += power * dt;
          s += v * dt; t += dt;
          if (s < 0.6 || s > Ltot - 0.6) {
            s = clamp(s, 0.6, Ltot - 0.6);
            const nv = -v * 0.5; heat += 0.5 * P.m * (v * v - nv * nv); v = nv;
          }
        },
        render() {
          const q = sample(s);
          cart.position.set(q.x - q.ty * 0.08, q.y + q.tx * 0.08, 0);
          cart.rotation.z = Math.atan2(q.ty, q.tx);
        },
        energies() { const q = sample(s); return { ke: 0.5 * P.m * v * v, pe: P.m * G * q.y, h: q.y }; },
        drawChart(ctx, w, h) {
          const { ke, pe } = this.energies(), tot = ke + pe + heat;
          const bars = [['Kinetic', ke, C.ke], ['Potential', pe, C.pe], ['Heat', heat, '#ff6b6b'], ['Total', tot, C.tot]];
          const max = Math.max(tot, 1) * 1.1 / 1000;
          const Lm = 46, Rm = 10, T = 14, B = 22, pw = w - Lm - Rm, ph = h - T - B;
          drawGrid(ctx, Lm, T, pw, ph, 0, max);
          const bw = pw / bars.length;
          ctx.textAlign = 'center'; ctx.font = '11px system-ui';
          bars.forEach(([name, val, col], i) => {
            const bh = ph * (val / 1000) / max, x = Lm + bw * i + bw * 0.18;
            ctx.fillStyle = col; ctx.fillRect(x, T + ph - bh, bw * 0.64, bh);
            ctx.fillStyle = '#c4cbdb'; ctx.textBaseline = 'alphabetic'; ctx.fillText(name, x + bw * 0.32, h - 6);
          });
        },
        readouts() {
          const { ke, pe, h } = this.energies();
          return [
            ['Speed', f(Math.abs(v)) + ' m/s'],
            ['Height', f(h) + ' m'],
            ['Kinetic energy', f(ke / 1000) + ' kJ'],
            ['Potential energy', f(pe / 1000) + ' kJ'],
            ['Heat from friction', f(heat / 1000) + ' kJ'],
            ['Total energy', f((ke + pe + heat) / 1000) + ' kJ'],
            ['Power lost to friction', f(power / 1000) + ' kW'],
            ['Can clear hill 2 (no friction)?', P.h2 < P.H ? 'yes' : 'no'],
          ];
        },
      };
    },
  };

  /* ---------------------------------------------------------------
     7. Momentum & collisions
     --------------------------------------------------------------- */
  const momentum = {
    id: 'momentum', cat: 'Mechanics', order: 40, name: 'Momentum & Collisions', tag: 'Momentum', color: '#4361ee',
    keywords: 'conservation of momentum elastic inelastic collision explosion recoil impulse restitution',
    blurb: 'Crash two air-track carts together, or let them push apart. Momentum is always conserved.',
    env: 'lab', dt: 1 / 1000,
    camera: { pos: [0, 5, 13], target: [0, 1, 0] },
    chart: { title: 'Momentum (kg·m/s)', series: [{ name: 'Cart 1', color: C.ke }, { name: 'Cart 2', color: C.pe }, { name: 'Total', color: C.tot }] },
    params: [
      { key: 'mode', type: 'select', label: 'Experiment', value: 'collision', options: [['collision', 'Collision'], ['explosion', 'Explosion / recoil']] },
      { key: 'm1', label: 'Mass of cart 1', min: 0.5, max: 5, step: 0.1, value: 2, unit: 'kg' },
      { key: 'm2', label: 'Mass of cart 2', min: 0.5, max: 5, step: 0.1, value: 1, unit: 'kg' },
      { key: 'u1', label: 'Velocity of cart 1', min: -5, max: 5, step: 0.1, value: 3, unit: 'm/s', show: P => P.mode === 'collision' },
      { key: 'u2', label: 'Velocity of cart 2', min: -5, max: 5, step: 0.1, value: -1, unit: 'm/s', show: P => P.mode === 'collision' },
      { key: 'e', label: 'Bounciness (1 = elastic, 0 = stick)', min: 0, max: 1, step: 0.05, value: 1, show: P => P.mode === 'collision' },
      { key: 'E', label: 'Spring energy released', min: 1, max: 30, step: 0.5, value: 10, unit: 'J', show: P => P.mode === 'explosion' },
    ],
    theory: `
      <p>Momentum is mass × velocity. In any collision or explosion with no outside force, the total stays the same:</p>
      <span class="eq">m₁u₁ + m₂u₂ = m₁v₁ + m₂v₂</span>
      <p><b>Elastic</b> collisions (bounciness 1) also keep the kinetic energy. <b>Inelastic</b> collisions lose some kinetic energy as heat and sound. If the carts stick together, the most energy is lost.</p>
      <p>In an <b>explosion</b> (recoil), the total momentum before is zero, so afterwards:</p>
      <span class="eq">m₁v₁ = −m₂v₂</span>
      <p>The lighter cart moves away faster. This is why a gun recoils and rockets work.</p>`,
    create(root, P) {
      const dyn = new THREE.Group(); root.add(dyn);
      const track = box(25, 0.2, 0.5, 0x3d4a66); track.position.y = 0.8; root.add(track);
      for (const x of [-12.4, 12.4]) { const s = box(0.2, 0.6, 0.7, 0x6c757d); s.position.set(x, 1.1, 0); root.add(s); }
      for (const x of [-10, 0, 10]) { const l = box(0.15, 0.7, 0.15, 0x2c3650); l.position.set(x, 0.35, 0); root.add(l); }
      let c1, c2, w1, w2, x1, x2, v1, v2, before, after, t, released, spring, A1, A2;
      const ke = () => 0.5 * P.m1 * v1 * v1 + 0.5 * P.m2 * v2 * v2;
      const snap = () => ({ p: P.m1 * v1 + P.m2 * v2, ke: ke() });
      return {
        reset() {
          clearGroup(dyn);
          w1 = 0.6 + 0.35 * Math.cbrt(P.m1); w2 = 0.6 + 0.35 * Math.cbrt(P.m2);
          c1 = box(w1, 0.5, 0.6, 0x4cc9f0); c2 = box(w2, 0.5, 0.6, 0xf8961e); dyn.add(c1, c2);
          const l1 = makeLabel(`${P.m1} kg`, 0.35); l1.position.y = 0.5; c1.add(l1);
          const l2 = makeLabel(`${P.m2} kg`, 0.35); l2.position.y = 0.5; c2.add(l2);
          A1 = new Arrow(0x4cc9f0, dyn, { label: 'v₁' }); A2 = new Arrow(0xf8961e, dyn, { label: 'v₂' });
          t = 0; released = false; after = null; spring = null;
          if (P.mode === 'collision') { x1 = -5; x2 = 3; v1 = P.u1; v2 = P.u2; }
          else {
            x1 = -w1 / 2 - 0.15; x2 = w2 / 2 + 0.15; v1 = 0; v2 = 0;
            spring = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.3, 12), std(0xe9ecef)); spring.rotation.z = Math.PI / 2; spring.position.set(0, 1.15, 0); dyn.add(spring);
          }
          before = snap();
          this.render();
        },
        step(dt) {
          t += dt;
          if (P.mode === 'explosion' && !released && t >= 0.6) {
            released = true;
            v1 = -Math.sqrt(2 * P.E * P.m2 / (P.m1 * (P.m1 + P.m2)));
            v2 = Math.sqrt(2 * P.E * P.m1 / (P.m2 * (P.m1 + P.m2)));
            after = snap(); spring.visible = false;
          }
          x1 += v1 * dt; x2 += v2 * dt;
          if (P.mode === 'collision') {
            const gap = (x2 - w2 / 2) - (x1 + w1 / 2);
            if (gap <= 0 && v1 > v2) {
              const p = P.m1 * v1 + P.m2 * v2, M = P.m1 + P.m2, du = v1 - v2;
              v1 = (p - P.m2 * P.e * du) / M; v2 = (p + P.m1 * P.e * du) / M;
              if (!after) after = snap();
              const mid = (x1 + w1 / 2 + x2 - w2 / 2) / 2; x1 = mid - w1 / 2; x2 = mid + w2 / 2;
            }
          }
          for (const k of [1, 2]) {
            const w = k === 1 ? w1 : w2;
            let x = k === 1 ? x1 : x2;
            if (x - w / 2 < -12.3) { x = -12.3 + w / 2; k === 1 ? (v1 = 0) : (v2 = 0); }
            if (x + w / 2 > 12.3) { x = 12.3 - w / 2; k === 1 ? (v1 = 0) : (v2 = 0); }
            k === 1 ? (x1 = x) : (x2 = x);
          }
        },
        render() {
          c1.position.set(x1, 1.15, 0); c2.position.set(x2, 1.15, 0);
          A1.set(V(x1, 1.75, 0), V(v1 * 0.35, 0, 0)); A2.set(V(x2, 2.05, 0), V(v2 * 0.35, 0, 0));
        },
        chartValues() { return [P.m1 * v1, P.m2 * v2, P.m1 * v1 + P.m2 * v2]; },
        readouts() {
          const out = [
            ['Velocity of cart 1', f(v1) + ' m/s'],
            ['Velocity of cart 2', f(v2) + ' m/s'],
            ['Total momentum before', f(before.p) + ' kg·m/s'],
            ['Total momentum after', after ? f(after.p) + ' kg·m/s' : '—'],
            ['Kinetic energy before', f(before.ke) + ' J'],
            ['Kinetic energy after', after ? f(after.ke) + ' J' : '—'],
          ];
          if (P.mode === 'collision') {
            out.push(['Kinetic energy lost', after ? f(100 * (1 - after.ke / Math.max(before.ke, 1e-9)), 1) + ' %' : '—']);
            out.push(['Type', P.u1 <= P.u2 ? 'No collision: carts moving apart' : P.e === 1 ? 'Elastic' : P.e === 0 ? 'Perfectly inelastic (stick)' : 'Inelastic']);
          } else if (after) {
            out.push(['m₁|v₁| vs m₂|v₂|', `${f(P.m1 * Math.abs(v1))} = ${f(P.m2 * Math.abs(v2))}`]);
          }
          return out;
        },
      };
    },
  };

  /* ---------------------------------------------------------------
     8. Moments, levers & equilibrium
     --------------------------------------------------------------- */
  const moments = {
    id: 'moments', cat: 'Mechanics', order: 50, name: 'Moments & Levers', tag: 'Equilibrium', color: '#90be6d',
    keywords: 'principle of moments torque seesaw lever pivot fulcrum centre of gravity metre rule balance',
    blurb: 'Balance a seesaw (or metre rule) by placing masses. Clockwise and anticlockwise moments are measured live.',
    env: 'lab', dt: 1 / 1000,
    camera: { pos: [0, 4, 12], target: [0, 1.5, 0] },
    chart: { title: 'Moments about the pivot (N·m)', series: [{ name: 'Clockwise', color: C.pe }, { name: 'Anticlockwise', color: C.ke }] },
    params: [
      { key: 'm1', label: 'Left mass m₁', min: 0.5, max: 10, step: 0.5, value: 4, unit: 'kg', live: true },
      { key: 'd1', label: 'Distance of m₁ (left)', min: 0, max: 4.5, step: 0.1, value: 2, unit: 'm', live: true },
      { key: 'm2', label: 'Right mass m₂', min: 0.5, max: 10, step: 0.5, value: 2, unit: 'kg', live: true },
      { key: 'd2', label: 'Distance of m₂ (right)', min: 0, max: 4.5, step: 0.1, value: 3, unit: 'm', live: true },
      { key: 'm3', label: 'Extra mass m₃', min: 0, max: 10, step: 0.5, value: 0, unit: 'kg', live: true },
      { key: 'x3', label: 'Position of m₃ (− left, + right)', min: -4.5, max: 4.5, step: 0.1, value: 1, unit: 'm', live: true },
      { key: 'Mb', label: 'Beam mass (uniform)', min: 0, max: 5, step: 0.1, value: 0, unit: 'kg', live: true },
      { key: 'p', label: 'Pivot position from beam centre', min: -2, max: 2, step: 0.1, value: 0, unit: 'm', live: true },
    ],
    theory: `
      <p>The <b>moment</b> (turning effect) of a force about a pivot is:</p>
      <span class="eq">moment = force × perpendicular distance</span>
      <p><b>Principle of moments:</b> a body is balanced when</p>
      <span class="eq">sum of clockwise moments = sum of anticlockwise moments</span>
      <p>Also, total upward force = total downward force, so the pivot pushes up with the total weight.</p>
      <p>A uniform beam's weight acts at its centre (its <b>centre of gravity</b>). Move the pivot away from the centre and the beam's own weight creates a moment. This is the classic "metre rule balanced at the 40 cm mark" exam question.</p>`,
    create(root, P) {
      const YP = 1.45;
      const fulcrum = new THREE.Mesh(new THREE.ConeGeometry(0.5, 1.4, 4), std(0x6c757d)); fulcrum.position.y = 0.7; fulcrum.rotation.y = Math.PI / 4; fulcrum.castShadow = true; root.add(fulcrum);
      const beam = new THREE.Group(); beam.position.y = YP; root.add(beam);
      const bdyn = new THREE.Group(); beam.add(bdyn);
      const wdyn = new THREE.Group(); root.add(wdyn);
      let th = 0, om = 0, items = [], arrows = [];
      const list = () => {
        const lo = -5 - P.p + 0.2, hi = 5 - P.p - 0.2;
        const l = [{ m: P.m1, x: clamp(-P.d1, lo, hi), c: 0x4cc9f0 }, { m: P.m2, x: clamp(P.d2, lo, hi), c: 0xf8961e }];
        if (P.m3 > 0) l.push({ m: P.m3, x: clamp(P.x3, lo, hi), c: 0x80ed99 });
        return l;
      };
      const momentsNow = () => {
        let cw = 0, acw = 0;
        for (const it of items) { const mo = it.m * G * it.x; mo > 0 ? (cw += mo) : (acw -= mo); }
        const bm = P.Mb * G * -P.p; bm > 0 ? (cw += bm) : (acw -= bm);
        return { cw, acw };
      };
      return {
        build() {
          clearGroup(bdyn); clearGroup(wdyn);
          const b = box(10, 0.15, 0.6, 0xc9a66b, { roughness: 0.7 }); b.position.set(-P.p, 0.075, 0); bdyn.add(b);
          for (let d = Math.ceil(-5 - P.p); d <= Math.floor(5 - P.p); d++) {
            const tk = box(0.025, 0.01, 0.6, 0x5c4630); tk.position.set(d, 0.155, 0); bdyn.add(tk);
            const lb = makeLabel(String(Math.abs(d)), 0.26, '#e9d8a6'); lb.position.set(d, 0.3, 0.42); bdyn.add(lb);
          }
          items = list();
          arrows = [];
          for (const it of items) {
            const s = 0.3 + 0.22 * Math.cbrt(it.m);
            it.mesh = box(s, s, s, it.c); it.mesh.position.set(it.x, 0.15 + s / 2, 0); it.s = s; bdyn.add(it.mesh);
            const lb = makeLabel(`${it.m} kg`, 0.3); lb.position.y = s / 2 + 0.25; it.mesh.add(lb);
            arrows.push(new Arrow(it.c, wdyn, { label: `${f(it.m * G, 0)} N` }));
          }
          this.beamArrow = P.Mb > 0 ? new Arrow(0xc9a66b, wdyn, { label: 'W beam' }) : null;
          this.upArrow = new Arrow(0xe9ecef, wdyn, { label: 'R' });
        },
        reset() { th = 0; om = 0; this.build(); this.render(); },
        onParam() { this.build(); },
        step(dt) {
          let tau = 0, I = 0.2 + P.Mb * (100 / 12 + P.p * P.p);
          for (const it of items) { tau += it.m * G * it.x; I += it.m * it.x * it.x; }
          tau += P.Mb * G * -P.p;
          tau *= Math.cos(th);
          om += (tau / I - 2.5 * om) * dt; th += om * dt;
          const maxR = Math.asin(Math.min(1, (YP - 0.05) / (5 - P.p))), maxL = Math.asin(Math.min(1, (YP - 0.05) / (5 + P.p)));
          if (th > maxR) { th = maxR; om = 0; } if (th < -maxL) { th = -maxL; om = 0; }
        },
        render() {
          beam.rotation.z = -th;
          const c = Math.cos(th), s = Math.sin(th);
          items.forEach((it, i) => {
            const lx = it.x, ly = 0.15 + it.s / 2;
            const wx = lx * c + ly * s, wy = YP - lx * s + ly * c;
            arrows[i].set(V(wx, wy, 0.5), V(0, -it.m * G * 0.03, 0));
          });
          if (this.beamArrow) this.beamArrow.set(V(-P.p * c, YP + P.p * s, 0.5), V(0, -P.Mb * G * 0.03, 0));
          const tot = items.reduce((q, it) => q + it.m, 0) + P.Mb;
          this.upArrow.set(V(0, 0.1, 0.55), V(0, tot * G * 0.012, 0));
        },
        chartValues() { const { cw, acw } = momentsNow(); return [cw, acw]; },
        readouts() {
          const { cw, acw } = momentsNow(), net = cw - acw;
          const tot = items.reduce((q, it) => q + it.m, 0) + P.Mb;
          const other = acw - (cw - (items[1] ? items[1].m * G * Math.max(items[1].x, 0) : 0));
          return [
            ['Sum of clockwise moments', f(cw) + ' N·m'],
            ['Sum of anticlockwise moments', f(acw) + ' N·m'],
            ['Resultant moment', f(Math.abs(net)) + ' N·m'],
            ['Status', Math.abs(net) < 0.05 ? 'Balanced (equilibrium)' : net > 0 ? 'Turns clockwise (right side down)' : 'Turns anticlockwise (left side down)'],
            ['For balance, m₂ should be at', P.m2 > 0 ? f(other / (P.m2 * G)) + ' m' : '—'],
            ['Reaction at pivot R', f(tot * G) + ' N'],
          ];
        },
      };
    },
  };

  /* ---------------------------------------------------------------
     9. Rotation & rolling race
     --------------------------------------------------------------- */
  const SHAPES = [
    { name: 'Sliding block', short: 'Block', k: 0, color: 0x9aa5b8 },
    { name: 'Solid sphere', short: 'Solid sphere', k: 2 / 5, color: 0xff6b6b },
    { name: 'Solid cylinder', short: 'Cylinder', k: 1 / 2, color: 0x80ed99 },
    { name: 'Hollow sphere', short: 'Hollow sphere', k: 2 / 3, color: 0xc77dff },
    { name: 'Hoop / ring', short: 'Hoop', k: 1, color: 0xf8961e },
  ];
  const rolling = {
    id: 'rolling', cat: 'Mechanics', order: 60, name: 'Rolling Race', tag: 'Rotational Motion', color: '#c77dff',
    keywords: 'moment of inertia rotational kinetic energy angular rolling without slipping torque',
    blurb: 'Race a sphere, a cylinder, a hoop and a sliding block down a ramp. The shape decides who wins.',
    env: 'lab', dt: 1 / 500,
    camera: { pos: [-3, 6, 15], target: [0, 1.8, 0] },
    chart: { title: 'Speed (m/s)', series: SHAPES.map((s, i) => ({ name: s.short, color: ['#9aa5b8', '#ff6b6b', '#80ed99', '#c77dff', '#f8961e'][i] })) },
    params: [
      { key: 'theta', label: 'Ramp angle', min: 5, max: 40, step: 1, value: 15, unit: '°' },
      { key: 'L', label: 'Ramp length', min: 4, max: 12, step: 0.5, value: 10, unit: 'm' },
    ],
    theory: `
      <p>A rolling object shares its energy between moving forward and spinning:</p>
      <span class="eq">KE = ½·m·v² + ½·I·ω², &nbsp; I = k·m·r²</span>
      <p>The bigger k is (more mass far from the axis), the more energy goes into spinning and the slower it moves forward:</p>
      <span class="eq">a = g·sinθ / (1 + k)</span>
      <p>k = 0 for a frictionless sliding block, 2/5 for a solid sphere, 1/2 for a solid cylinder, 2/3 for a hollow sphere, and 1 for a hoop.</p>
      <p>Mass and radius don't matter, only the shape. A small marble beats a big hoop every time.</p>`,
    create(root, P) {
      const dyn = new THREE.Group(); root.add(dyn);
      const R = 0.35, LANES = [-3, -1.5, 0, 1.5, 3];
      let th, w, h, t, objs;
      return {
        reset() {
          clearGroup(dyn); th = P.theta * DEG; w = P.L * Math.cos(th); h = P.L * Math.sin(th); t = 0;
          dyn.add(wedge(th, P.L, 8, 0x3d4a66));
          const fin = box(0.08, 0.03, 8, 0xff6b6b); fin.position.set(w / 2 - 0.05, 0.03, 0); dyn.add(fin);
          objs = SHAPES.map((sh, i) => {
            let mesh;
            if (sh.k === 0) mesh = box(0.6, 0.6, 0.6, sh.color);
            else if (sh.k === 0.5) { const g = new THREE.CylinderGeometry(R, R, 0.6, 32); g.rotateX(Math.PI / 2); mesh = new THREE.Mesh(g, std(sh.color)); }
            else if (sh.k === 1) mesh = new THREE.Mesh(new THREE.TorusGeometry(R - 0.05, 0.06, 12, 40), std(sh.color, { metalness: 0.5 }));
            else mesh = new THREE.Mesh(new THREE.SphereGeometry(R, 32, 20), std(sh.color, sh.k > 0.5 ? { transparent: true, opacity: 0.6 } : {}));
            mesh.castShadow = true;
            if (sh.k > 0) { const bar = box(2 * R * 0.95, 0.06, 0.07, 0x1b1f2a); bar.position.z = sh.k === 0.5 ? 0.31 : 0; mesh.add(bar); }
            dyn.add(mesh);
            const lab = makeLabel(sh.short, 0.34); lab.position.set(-w / 2 - 0.6, h + 0.6, LANES[i]); dyn.add(lab);
            const a = G * Math.sin(th) / (1 + sh.k);
            return { ...sh, mesh, a, z: LANES[i], tf: Math.sqrt(2 * (P.L - 0.7) / a) };
          });
          this.render();
        },
        step(dt) { t += dt; },
        render() {
          const dn = V(Math.cos(th), -Math.sin(th), 0), nm = V(Math.sin(th), Math.cos(th), 0);
          for (const o of objs) {
            const s = 0.35 + 0.5 * o.a * Math.min(t, o.tf) ** 2;
            const rr = o.k === 0 ? 0.3 : R;
            o.mesh.position.set(-w / 2, h, o.z).addScaledVector(dn, s).addScaledVector(nm, rr);
            o.mesh.rotation.z = -th - (o.k > 0 ? (s - 0.35) / R : 0);
          }
        },
        chartValues() { return objs.map(o => o.a * Math.min(t, o.tf)); },
        readouts() {
          const order = [...objs].sort((a, b) => a.tf - b.tf);
          return objs.map(o => [`${o.name} (k = ${o.k === 0 ? 0 : o.k === 0.4 ? '2/5' : o.k === 0.5 ? '1/2' : o.k === 1 ? '1' : '2/3'})`,
            `${f(o.tf)} s ${t >= o.tf ? '✓' : ''}`]).concat([
            ['Winner', order[0].name],
            ['Last place', order[order.length - 1].name],
          ]);
        },
      };
    },
  };

  /* ---------------------------------------------------------------
     10. Pulleys & simple machines
     --------------------------------------------------------------- */
  const pulleys = {
    id: 'pulleys', cat: 'Mechanics', order: 70, name: 'Pulleys & Machines', tag: 'Simple Machines', color: '#e9c46a',
    keywords: 'block and tackle mechanical advantage velocity ratio efficiency load effort work machine',
    blurb: 'Lift a heavy load with a small effort using a block-and-tackle pulley system.',
    env: 'lab', dt: 1 / 1000,
    camera: { pos: [4, 6, 12], target: [0, 5, 0] },
    chart: { title: 'Heights (m)', series: [{ name: 'Load', color: C.a }, { name: 'Effort', color: C.pe }] },
    params: [
      { key: 'n', label: 'Supporting ropes (velocity ratio)', min: 1, max: 6, step: 1, value: 3 },
      { key: 'M', label: 'Load mass', min: 1, max: 50, step: 1, value: 20, unit: 'kg' },
      { key: 'me', label: 'Effort mass', min: 1, max: 30, step: 0.5, value: 9, unit: 'kg' },
      { key: 'eta', label: 'Efficiency (friction)', min: 0.3, max: 1, step: 0.01, value: 0.8, live: true },
    ],
    theory: `
      <p>A pulley system lets a small <b>effort</b> lift a large <b>load</b>, but the effort has to move further.</p>
      <span class="eq">Velocity ratio VR = effort distance / load distance = number of supporting ropes</span>
      <span class="eq">Mechanical advantage MA = load / effort</span>
      <span class="eq">Efficiency = MA / VR × 100% = work output / work input × 100%</span>
      <p>Friction and the weight of the lower pulley block make real machines less than 100% efficient. The load rises only if</p>
      <span class="eq">effort × VR × efficiency > load</span>`,
    create(root, P) {
      const TOP = 10.2, UY = 9.5;
      const beam = box(5, 0.25, 1, 0x3d4a66); beam.position.y = TOP; root.add(beam);
      for (const x of [-2.4, 2.4]) { const p = box(0.2, TOP, 0.2, 0x3d4a66); p.position.set(x, TOP / 2, 0); root.add(p); }
      const dyn = new THREE.Group(); root.add(dyn);
      let yl, ye, v, win, wout, done, load, eff, lower, segs, eRope, eRope2, xs, n;
      const Y0L = 0.45, Y0E = 8.5;
      const wheel = (x, y) => {
        const g = new THREE.CylinderGeometry(0.18, 0.18, 0.1, 24); g.rotateX(Math.PI / 2);
        const m = new THREE.Mesh(g, metal()); m.position.set(x, y, 0); return m;
      };
      return {
        reset() {
          clearGroup(dyn); n = P.n; v = 0; win = 0; wout = 0; done = '';
          xs = Array.from({ length: n }, (_, i) => (i - (n - 1) / 2) * 0.3);
          const upper = new THREE.Group(); dyn.add(upper);
          const hang = rod(0.03); cylBetween(hang, V(0, UY, 0), V(0, TOP, 0)); upper.add(hang);
          upper.add(at(box(n * 0.3 + 0.3, 0.45, 0.3, 0x6c757d), 0, UY, -0.1));
          for (let i = 0; i < Math.ceil(n / 2); i++) upper.add(wheel((i - (Math.ceil(n / 2) - 1) / 2) * 0.4, UY));
          load = box(1.1, 0.9, 1.1, 0x80ed99); dyn.add(load);
          const ll = makeLabel(`Load ${P.M} kg`, 0.32); ll.position.y = 0.75; load.add(ll);
          lower = new THREE.Group(); dyn.add(lower);
          if (n >= 2) {
            lower.add(at(box(n * 0.3 + 0.2, 0.35, 0.3, 0x6c757d), 0, 0, -0.1));
            for (let i = 0; i < Math.floor(n / 2); i++) lower.add(wheel((i - (Math.floor(n / 2) - 1) / 2) * 0.4, 0));
          }
          eff = box(0.55, 0.55, 0.55, 0xf8961e); dyn.add(eff);
          const le = makeLabel(`Effort ${P.me} kg`, 0.32); le.position.y = 0.5; eff.add(le);
          segs = xs.map(() => { const r = rod(0.018); r.material = std(0xe9d8a6); dyn.add(r); return r; });
          eRope = rod(0.018); eRope.material = std(0xe9d8a6); dyn.add(eRope);
          eRope2 = rod(0.018); eRope2.material = std(0xe9d8a6); dyn.add(eRope2);
          yl = Y0L; ye = Y0E;
          this.render();
        },
        step(dt) {
          if (done) return;
          const up = P.me * n * P.eta - P.M, dn = P.M * P.eta - P.me * n, I = P.M + P.me * n * n;
          const a = up > 0 ? up * G / I : dn > 0 ? -dn * G / I : 0;
          v += a * dt;
          const dy = v * dt;
          yl += dy; ye -= n * dy;
          if (dy > 0) { wout += P.M * G * dy; win += P.me * G * n * dy; }
          const ylMax = n >= 2 ? UY - 1.35 : UY - 0.9;
          if (yl > ylMax) { yl = ylMax; v = 0; done = 'Load reached the top'; }
          if (yl < Y0L) { yl = Y0L; ye = Y0E; v = 0; }
          if (ye < 0.3) { ye = 0.3; v = 0; done = 'Effort reached the ground'; }
        },
        render() {
          load.position.set(0, yl, 0);
          const ly = yl + 0.45 + (n >= 2 ? 0.3 : 0);
          lower.position.set(0, ly, 0);
          xs.forEach((x, i) => cylBetween(segs[i], V(x, UY - 0.15, 0.05), V(x, n >= 2 ? ly : yl + 0.45, 0.05)));
          const ex = -1.7;
          eff.position.set(ex, ye, 0);
          cylBetween(eRope, V(xs[0], UY + 0.15, 0.05), V(ex, UY + 0.15, 0.05));
          cylBetween(eRope2, V(ex, UY + 0.15, 0.05), V(ex, ye + 0.28, 0.05));
        },
        chartValues() { return [yl - Y0L, ye]; },
        readouts() {
          return [
            ['Velocity ratio (VR)', String(n)],
            ['Load', f(P.M * G, 0) + ' N'],
            ['Effort', f(P.me * G, 0) + ' N'],
            ['Mechanical advantage = load/effort', f(P.M / P.me)],
            ['Efficiency = MA/VR', f(100 * P.M / (P.me * n), 0) + ' %  (machine: ' + f(P.eta * 100, 0) + ' %)'],
            ['Effort needed to lift', f(P.M * G / (n * P.eta), 0) + ' N'],
            ['Work output (load raised)', f(wout, 0) + ' J'],
            ['Work input (effort)', f(win, 0) + ' J'],
            ['Status', done || (v > 1e-6 ? 'Lifting' : P.me * n * P.eta > P.M ? 'Lifting' : 'Effort too small: load stays put')],
          ];
        },
      };
    },
  };

  return [motion, vectors, newton, incline, circular, coaster, momentum, moments, rolling, pulleys];
});
