# The cozy room in 3D

`main.js` here is the source of `assets/js/cozy3d.js`, the 3D version of the
cozy room (the one you get with "Detailed graphics" on). It bundles three.js,
so it's built once and committed; `cozy.js` only loads it when someone catches
the dog. Jekyll doesn't publish this folder (it starts with `_`).

Build (from a folder with `three` and `esbuild` installed, `NODE_PATH`
pointing at its `node_modules`):

```sh
npx esbuild _src/cozy3d/main.js --bundle --format=esm --minify --target=es2019 \
  --legal-comments=none --outfile=assets/js/cozy3d.js \
  --banner:js="/* The cozy room in 3D. Source: _src/cozy3d/main.js. Bundles three.js (MIT License, Copyright 2010-2026 three.js authors) and meshoptimizer's decoder (MIT License, Copyright 2016-2026 Arseny Kapoulkine). */"
```

The models in `assets/cozy/` were made in Meshy (image to 3D, then remeshed to
10K-30K triangles) and shrunk with glTF-Transform: WebP textures (1024px colour,
512px normals, 256px roughness), quantized, meshopt-compressed. The mug was cut
off the laptop model so it can sit on the table.

The pixel room, the dog in his bed (asleep and awake) and the trotting dog are
PixelLab art. The trotting dog was recoloured to match the real one.
