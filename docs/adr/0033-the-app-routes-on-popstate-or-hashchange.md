# The app routes on popstate or hashchange, whichever comes first

`#treino/2026-10-06` opens Treino on that date. The app listens for both `popstate` and `hashchange`, because `popstate` fires with the navigation itself and `hashchange` only after the next frame; routing on whichever comes first avoids a frame of the old date.
