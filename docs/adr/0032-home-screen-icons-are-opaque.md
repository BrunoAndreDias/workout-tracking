# Home screen icons are opaque

iOS fills a transparent home screen icon with black, so `scripts/build-icons.mjs` draws `public/favicon.svg` on an opaque square in the light theme's background colour, at each icon size. Each icon's `fill` is the share of the square the logo takes; the maskable icon keeps the logo inside the 80 % safe circle that Android may crop to.
