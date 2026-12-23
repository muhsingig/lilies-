# Lilies for You

The garden opens directly over a field of lilies. After the sunset flight, fireflies spell “for you” in the moonlight. This edition uses lilies for every bloom, with matching stems, buds and foliage. Blue, teal and lavender tones include artistic color treatments.

## Play

Download [Lilies for You.html](offline/Lilies%20for%20You.html) using the Download raw file button and open it in your browser. The file contains all the images, font and code. You can share that file directly.

Tap the scene to send up a heart. Use the buttons at the bottom right to pause or replay. Drag along the bottom to jump to another part of the flight. Space toggles playback, R restarts, and Home and End select the opening and closing frames. With reduced motion enabled, the page starts at the moonlit message. Press play to begin the flight.

## Source

Serve the contents of `dist` on a static web host. For a local preview run `python -m http.server 4854 --bind 127.0.0.1 --directory dist` in this folder and visit http://127.0.0.1:4854/ in your browser. No package installation or build is needed.

- `field.js` places the lily clusters, leaves and grass, and defines the camera flight.
- `light.js` renders the field with WebGL 2 and controls the sky and petal colors. `fallback.js` provides a simpler Canvas rendering.
- `fireflies.js` places the stars, heart outlines and handwritten particle message.
- `index.html`, `garden.css` and `garden.js` handle layout and playback.

The four botanical sheets in `dist/assets` were created with built-in ImageGen. Their prompts are in `Artwork.txt`. Great Vibes is bundled with its SIL Open Font License. The flight and message are inspired by [the garden Reel](https://www.instagram.com/reel/DhAxt78RG4z/). The website is silent.

