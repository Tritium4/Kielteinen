# Migri: Kielteinen päätös

A first-person stamping game. You sit at an office desk, your left hand keeps moving permit applications from one stack to the other, and your right hand holds a big stamp that says DENIED.

- **First press**: the stamp swings over the form. **Second press**: it comes down.
- Hit the marked decision box. The closer to the middle, the more points. Five in a row raises the multiplier.
- Two perfect stamps in a row load a double stamp: the next press stamps twice on its own, for extra points. Each further perfect adds one more, up to five. Anything less than perfect resets it.
- A form that leaves without a valid stamp is granted by accident and costs 50 points.
- Between forms the left hand takes a sip of coffee. When the pace gets too fast, it only has time while a new pile is dropping. At that speed it makes rude gestures at the pile instead. Stamping while the mug is in the air makes it wobble and spill.
- In the afternoon a censored naked colleague and a pink elephant walk past behind the monitor.
- After the elephant comes the slump: the pace drops, the head leans on the right hand and the eyelids sink.
- At 16:00 the stamp goes through the computer screen.
- A shift runs from 08:00 to 16:00 (two minutes) and keeps getting faster. When the pile runs out, a new one drops from above.
- Controls: touch, mouse, or Space/Enter. Esc or P pauses.

This is satire. It is not affiliated with the Finnish Immigration Service, and all applicants are fictional.

## Development

`index.html` is generated and fully self-contained. It loads nothing from the network. Edit `src/`, then:

    npm install
    npm run build

| File | What it does |
| --- | --- |
| `src/main.js` | Game rules, both hands' movement, camera, input. Tuning values are at the top. |
| `src/forms.js` | The application forms and where their decision boxes are |
| `src/paper.js` | Bending sheets, stamp imprints, stacks |
| `src/hands.js` | Hand skin, poses, sleeves |
| `src/office.js` | Desk items and the blurred room behind |
| `src/stamp.js`, `src/textures.js`, `src/audio.js` | Stamp and ink pad, drawn textures, synthesised sound plus one recorded voice (`assets/sounds`) |
| `src/template.html` | Page, menus and styles |

Opening `index.html#manual` stops the clock, so tests can step the game through `window.__migri`.

## Credits

- [three.js](https://threejs.org), MIT
- Hand models: WebXR generic hand from `@webxr-input-profiles/assets`, MIT
- Office lighting (`office-light.exr`): `@pmndrs/assets`, CC0
- Fonts: Barlow Condensed, Public Sans, Courier Prime, Caveat (SIL OFL 1.1), Homemade Apple (Apache 2.0)
