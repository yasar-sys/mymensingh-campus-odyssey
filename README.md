# Mymensingh Campus Odyssey

The attached index.html is my finished 3D campus of Mymensingh Engineering College (MEC), built with Three.js. Treat it as the reference and source of truth. Improve it, especially for phones.

KEEP
- Every building, road and layout, plus all textures, lighting, weather and time of day.
- All 3D models and animations, walk mode (first/third person), building interiors and stairs, drone, tour, NPC talk, building directory, UHD toggle and the ☰ menu.
- The credits and their Facebook links.
- Do not replace anything with a generic scene or placeholder. Do not rewrite in another 3D framework.

STRUCTURE
- Serve it as static files (public/campus.html, opened from the site root) so the build tool does not change the module script or import map.
- Decode the base64 GLB models in `const A={...}` by script into public/models/<key>.glb and load them with GLTFLoader.loadAsync.
- You may split the JavaScript into modules, one step at a time, testing after each.

PHONE PERFORMANCE (main goal)
- Show a loading screen with real progress. Show the campus first, then load models in the background.
- Detect weak devices and start on Low quality. Lower pixel ratio and shadows automatically if frame rate stays under 25 fps.
- Pause rendering when the tab is hidden. Reduce grass, NPC and vehicle detail with distance.
- Compress the models and textures if it causes no visible loss.
- Handle WebGL context loss with a reload message.

PHONE CONTROLS
- Joystick on the left, camera drag on the right, both working at the same time. Pinch to zoom.
- Large Run, Enter and Exit buttons that respect safe areas, in portrait and landscape.
- Test on iPhone Safari and Android Chrome screen sizes.

OPTIONAL
- You may suggest further upgrades, but list them and ask me before doing them.

WORKING RULES
- Work in small steps and tell me what changed after each one.
- If something cannot be done or cannot be tested, say so clearly.  If anything need to change and updated you do it such as rainy,sunny,foogy,snow and your can change the drone style and so on

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://mymensingh-campus-odyssey.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/4a7f222d-f3e7-4ad6-94bf-7052e7f65b43).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
