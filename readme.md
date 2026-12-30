# Schizophyllum Commune — Interactive Particle Lab

A browser-based 3D particle field that responds to hand movement in real time. Three.js renders the simulation, while MediaPipe Hands interprets webcam input locally in the browser.

## Experience

- **3,000-point particle field** with a soft, organic idle motion.
- **Gesture interaction:** an open palm pushes particles away; a closed fist draws them inward.
- **Two-hand scaling:** move your hands apart to expand the field and closer together to contract it.
- **Motion wake:** move your hand through the frame to leave a trail of particle movement.
- **Live dashboard:** frame rate, tracked hands, field scale, camera status, and a compact gesture guide.
- **Appearance controls:** choose Aurora, Ember, or Glacier colours and adjust particle size.
- **Playback controls:** pause, resume, or reset the field at any time.

## Run locally

The webcam API requires a secure browser context. Use `localhost` for local development rather than opening the HTML file directly.

1. Clone the repository:
   ```bash
   git clone https://github.com/Ojas-space/schizophyllum_commune.git
   cd schizophyllum_commune
   ```
2. Start a local web server:
   ```bash
   python -m http.server 8000
   ```
3. Open [http://localhost:8000](http://localhost:8000) in a browser.
4. Allow camera access when prompted and place one or both hands in view.

A recent version of Chrome, Edge, or Firefox with WebGL support and a working webcam is recommended. Three.js and MediaPipe are loaded from jsDelivr, so an internet connection is required for the libraries.

## Controls

| Input | Result |
| --- | --- |
| Open palm | Repel nearby particles |
| Closed fist | Attract nearby particles |
| Move one hand | Influence the field and create a wake |
| Move two hands apart / together | Expand / contract the particle field |
| Appearance panel | Change palette and point size |
| Pause button | Freeze / resume simulation |
| Reset field | Restore the original particle positions |

### Keyboard shortcuts

| Key | Action |
| --- | --- |
| `Space` | Pause / resume |
| `R` | Reset the particle field |
| `H` | Hide / show the camera preview |

## Deployment

The repository includes GitHub Actions workflows for JavaScript syntax checks and interface smoke checks. After changes are merged into `master`, the Pages workflow publishes the static site. Once the first deployment succeeds, the site is available at:

[https://ojas-space.github.io/schizophyllum_commune/](https://ojas-space.github.io/schizophyllum_commune/)

The repository's **Settings → Pages** must allow GitHub Actions as the build and deployment source.

## Project structure

- `index.html` — dashboard layout and application shell.
- `style.css` — design tokens, responsive layout, panels, and interaction states.
- `ui.js` — dashboard status, controls, keyboard shortcuts, and toast feedback.
- `main.js` — Three.js particle simulation and MediaPipe hand tracking.
- `scripts/smoke-check.mjs` — dependency-free structural smoke checks.

## Camera privacy

The webcam stream is read by the browser and passed to the local MediaPipe tracking code. This project does not contain an upload endpoint or send camera frames to an application server. The third-party tracking and rendering libraries are fetched from jsDelivr.

## Technology

- [Three.js](https://threejs.org/) for WebGL rendering.
- [MediaPipe Hands](https://developers.google.com/mediapipe/solutions/vision/hand_landmarker) for hand landmarks.
- HTML, CSS, and vanilla JavaScript for the interface and application logic.

## License

Open-source project for personal and educational use.
