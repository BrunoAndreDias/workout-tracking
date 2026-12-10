# Each kind of field has one save model

The app had four ways for a field to save, and none was written down. A rename saved on blur or Enter, and Escape dropped it. A number saved on every keystroke, and Escape did nothing. The add fields in `Material` and the exercise search listened for Enter by hand. `Novo plano de treino` and the feedback form used a `<form>`.

Each kind of field now has one model:

- A name field sits in a `<form>` and saves on submit, from Enter or `Guardar`; Escape or `Cancelar` drops the draft, and leaving the field saves nothing. It uses `useRenameDraft`. It saved on blur until ADR-0047.
- A number field saves each value that parses as the user types, so the muscle counts and the run lines follow at once. Typing `12` saves `1` first. Escape puts back the value the field had when it took focus, and saves it. It uses `useDraftText`.
- A field that adds or picks something sits in a `<form>` and acts on submit. The submit event comes from Enter on a keyboard and from the Go key on the iPhone, so no field reads Enter itself.
- A note saves on every keystroke, with no draft and no Escape. A note has no value to put back, and an Escape would lose dictated text.

## Considered options

- Save every field on blur or Enter, numbers included. That gives one rule, but the counts would stop following the typing, and a value would wait in the field until the user left it.
- Leave the four models as they were. A new field would copy whichever one its author found first.
