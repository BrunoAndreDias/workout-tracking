# Panels are native modal dialogs, and a rename saves only when submitted

A `Panel` is a `<dialog>` opened with `showModal()`. The browser keeps focus inside it, makes the page under it inert, and puts focus back on the element that opened it when it closes. Before, `Panel` did this by hand: a `focusin` listener on `document`, added when the module loaded, remembered the opener, and a `MutationObserver` and an `onBlur` pulled focus back into the panel. Each patch covered one way focus could leave, and the order they ran in decided where it landed.

`Panel` renders its content only after `showModal()`, so a child's `autoFocus` runs in an open dialog; a closed one is not rendered and refuses focus. Escape is handled on `keydown`, which also stops the dialog's own `cancel`; a `cancel` from anything else (a back gesture) goes the same way. React passes `cancel` and `close` up to the dialog a nested one sits in, so each handler acts only on its own dialog's events. The dimmed area is the dialog itself, beside the panel, and a click on it closes the panel. The page's scroll locks through CSS while a panel is open.

The exercise picker opens the muscle detail as a second `Panel` nested inside its own, so the list stays mounted under it: its scroll stays where it was, and closing the detail returns focus to the row's `Ver músculos` button. A button that removes itself when clicked, such as the calendar's `Este mês`, moves focus to its neighbour itself.

A rename is a `<form>`, which changes the name-field line of ADR-0036. Enter or `Guardar` submits it, `Cancelar` is a plain button and Escape cancels. Leaving the field saves nothing. Before, it saved on blur, and `Cancelar` had to stop its own `mousedown` so the field would not blur and save the name the user was cancelling; a keyboard or touch path that blurred the field first saved it anyway. The plan title's form, which has `Guardar` and `Cancelar`, stays open with the draft when focus leaves it. A `Clica para renomear` field has no buttons, so leaving it drops the draft and shows the name again.

## Considered options

- Keep saving on blur but skip the save when focus moves to `Cancelar`, and pass the opener into `Panel` as a ref. Smaller, but iOS Safari does not focus a tapped button, so the blur's `relatedTarget` is often empty and the check fails the same way.
- Keep the patches and add e2e checks for cancelling by keyboard and touch. It finds out whether they hold without making them simpler.
- Save a `Clica para renomear` field on blur, as before. It is the one place a tap outside is the only way out on a phone without pressing return, but it would keep two rules for one kind of field.
