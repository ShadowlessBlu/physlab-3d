# PhysLab 3D

Interactive 3D physics simulations for senior high school (SHS) students, following the WASSCE syllabus (and useful for GCSE/A-Level and AP/IB too).

**Live site:** https://shadowlessblu.github.io/physlab-3d/

Every simulation runs in the browser, with no install or sign-up. Each one has sliders to change the setup, live measurements, a graph and a short explanation with the key formulas. You can drag to rotate the 3D view, right-drag to pan and scroll to zoom.

## Simulations

**Mechanics**
- Motion graphs (displacement, velocity and acceleration, with ticker-tape dots)
- Vectors and resolving forces
- Newton's laws (crate with friction, person on a scale in a lift)
- Inclined plane with friction
- Projectile motion
- Circular motion (horizontal, and a vertical loop)
- Work, energy and power (roller coaster)
- Momentum and collisions (elastic, inelastic, explosion/recoil)
- Moments and levers (principle of moments)
- Rotational motion (rolling race)
- Pulleys and machines (MA, VR, efficiency)
- Springs and resonance
- Pendulums (simple 3D, and a chaotic double pendulum)
- Gravity and orbits

**Fluids & Heat:** gas molecules and the kinetic theory (Maxwell–Boltzmann distribution, ideal gas law)

**Waves & Light:** waves and interference (point sources, drum membrane modes)

**Electricity & Magnetism:** charged particles in electric and magnetic fields

More topics are on the way: fluids and heat, waves and optics, electricity and magnetism, and modern physics.

## Running it locally

Open `index.html` in a browser. Keep the `sims` folder next to it. An internet connection is needed the first time to load the 3D library (three.js).

Keyboard: `Space` play/pause, `R` reset.

## How it's built

- Plain HTML and JavaScript with [three.js](https://threejs.org/) for the 3D view. There is no build step.
- `index.html` holds the app and the first seven simulations.
- `sims/*.js` are simulation packs. Each adds its simulations to `window.PHYSLAB_SIMS`.
