# Learnings

What was tried, and what it taught. Add a line whenever a film, the light or a
move is liked, disliked or fixed. Never delete one: if it stops being true,
say what replaced it.

## Light

- **It is a seamless studio.** Photographers call it an infinity cove: the
  floor runs into the wall with no line, so the stage feels small and the
  world endless. Any visible edge between floor and wall ends that.
- **One softbox does the work**: a big soft lamp, up on the left and a little
  in front. Soft light from everywhere fills the rest.
- **The lamp must stand a little in front.** Straight above, every front face
  went grey and looked cheap.
- **Shadows fall to the right**, dark and sharp where a block touches the
  floor, lighter and softer further away. Without them everything floats.
- **White clay is a shade darker than the floor.** At the same white, the tops
  of blocks melted into the floor.
- A lamp on a block lights itself only. When it lit the floor, the block's
  shadow turned green.

### Dark

- **"The dark theme is actually really bad."** The greyish room made black
  blocks look dirty. Now the room is almost black and what is on it is lighter:
  the nearer to the viewer, the lighter. No block is darker than the room.
- Tried and disliked: a dark with a blue or violet tint. "They are not dark
  colours." Greys are neutral, and only the accent has a hue.
- Tried and disliked, as `evening`, `graphite` and `night`: three rooms with a
  mood of their own. None was chosen.
- **Dark is the same studio with its walls nearly black**: same blocks, same
  lamp, same shadows. White things are matte silver there.
- Tried and disliked: a blue floor, bright outlines and glowing embers. It
  looked weird.
- Tried and disliked: a lit pool of floor that ends in black. You see where
  the floor stops, so the space feels small.
- **"The frame looks white, while everything looks dark."** This was about the
  frame of a web page, so it has a colour of its own, `frame`, that stays dark.
  Turning every white block dark because of it was a mistake.
- **"Why do we need 2 shades?"** The floor was charcoal and ran into a black
  wall. In the dark as in the light, floor and wall are one shade, so the
  space has no end. `ground` in `theme.ts` is a little darker than `back`
  because the lamp lifts it to the same shade: change both together.
- **"There is a bit of white, even on the edges."** Tried and disliked: a rim
  light and a strong shine on dark blocks. They drew white outlines and washed
  out the tops. Shape comes from the lamp alone.
- The floor cannot be black, or no shadow shows on it.

## Shape and colour

- Crisp slabs with a small soft edge look made. Puffy rounded cubes look like
  toys.
- See blocks slightly from the side and above. Straight from the front, a
  slab is only a rectangle.
- White clay, and one strong colour for what matters. The colours are Tailwind's,
  from `src/theme/colours.ts`: one shade for light, one for dark.
- Avoid red with green, teal with pink, and blue with violet, side by side.
- No faces, no glass, no noise in the picture.

### Sprinkle colour

- **"If everything is highlighted, nothing is highlighted."** A blue client, a
  violet server, an amber bridge and pink rules were each a good colour, and
  together they said nothing. This is staging, the third of the old animation
  principles: one clear idea at a time.
- **Build it all in greys first.** It must be clear without colour: shape, icon
  and name tell a client from a server.
- **Then one accent, for what the voice talks about now.** When it talks about
  the next thing, the colour moves there and the last one goes back to grey.
  Only one thing on the screen has it. The two ends of one trip may share it.
- It moves by a swap: the grey one leaves and the coloured one comes at the
  same spot. A rule on a group is blue; the copies that flow down are grey.
- A second colour needs a second meaning that words and shape cannot carry.
- In code, colour one word, not every key.
- Quiet print still has to be read: 4.5 to 1 against what it stands on.

## Moves

- **There is one way of moving.** Three personas were built, from calm to
  bouncy. Choosing between them helped nobody, and the bouncy one looked
  cartoony. Smooth and quiet won.
- **"It doesn't feel like gravity."** Falling blocks used to brake before the
  floor, as if set down by a hand. Easing is for things that are carried.
  What falls only gets faster, until it touches.
- **One gravity, 50**, for every fall and leap. At 14 things floated, and 28
  was still "too slow". A fixed
  time for every jump makes high ones snap and low ones float.
- **"There is no force."** A leap needs a push: sink and lean away for a fifth
  of a second, hold, then spring. A third of a second in all.
- **"The arc looks very weird."** Going up first and then over cleared the
  box's corner, but nothing can steer in the air. Keep one speed across, and
  throw higher instead.
- **"The server got squished, but the ball stays there."** What stands on a
  block must go down with it. That is the library's work, never the film's.
- **The sound is at the touch**, to the frame, and as loud as the landing is
  hard. A sound placed by hand was wrong as soon as a move changed.
- A ball bounces twice, low. A block never does.
- Land, spring back once, and be still. Ringing is noise.
- Squash stays under a seventh and stretch at a twentieth. They are felt, not
  seen.
- The top of a block lags when it sets off or stops, by so little that it is
  only felt. More looked like jelly.
- **A press is a touch, not a breath.** It swelled down and up on a slow curve
  of its own, and lined up with nothing. It goes down at once, holds, and
  springs back like a landing. `press().down` is the second it is deepest.
- After each move comes a rest of a third of a second. That is when it is
  understood.
- One thing moves at a time. Two at once only when they are one event.
- Colour changes are slow, four tenths of a second, so they are noticed.

### The old animation principles, and where they are

| Principle              | Here                                                    |
| ---------------------- | ------------------------------------------------------- |
| Squash and stretch     | `drop`, `leapTo` and `press`; `soft` on the block       |
| Anticipation           | `leapTo` sinks and leans away first                     |
| Staging                | One thing at a time: the camera, and the one accent     |
| Straight ahead or pose | Pose to pose: a film says where, the move finds the way |
| Follow through         | The spring back after a landing; a block's top lags     |
| Slow in, slow out      | `travelTo`, `turnTo` and the camera; never a fall       |
| Arcs                   | `leapTo`                                                |
| Secondary action       | What is landed on gives; what stands on it goes along   |
| Timing                 | Gravity for falls, distance for travel, then a rest     |
| Exaggeration           | Left out on purpose                                     |
| Solid drawing          | Real blocks, real light, contact shadows                |
| Appeal                 | Few blocks, clean shapes, white space                   |

## Camera

- **"There is too much camera movement. It is not intentional."** A slide to a
  new place for each chapter looked like travelling for its own sake. The
  lesson that replaced it has one picture, and the camera never moves: what is
  explained changes inside it. Things move over to make room, once.
- If one picture can hold the whole lesson, start with
  `camera.stand({ x, y, z, wide })` and leave the camera alone.

- It moves for a reason: to show what matters, or to make room for it.
- 1.4 to 2 s, still before and after.
- Never while a block makes its important move, unless it follows it.

## Story

- **Show one block, one move or one shot at a time.** The first demos mixed
  them in little stories, and it was not clear what was being shown.
- Write the sentences first, then one move for each.
- Check a film with the sound off, from a sheet of 12 pictures.
- The voice is Kokoro's `af_heart`. Faster than 0.93 sounded sold; new lines
  are spoken at 0.86, because 0.93 was too fast to follow in a lesson.

## Lessons are stories

How a film that teaches something goes. **What is an Effect?**, in
`apps/films/films/demos/`, is the pattern: a new lesson keeps its shape and
tells another story.

- **"Right now it feels like: this is a this thing."** The first lesson had
  a machine called `loadUser`, and named its parts one after another. Every
  sentence was true and nothing happened to anyone. A list of facts is not a
  story.
- **"This whole box looks nice, but it is not really that helpful."** A box
  hides the one thing worth seeing: what goes on inside. Show the idea as a
  place where something can happen.

### The story

1. **Somebody wants something.** Say it in the first sentence, with only them
   in the picture. "Ada is waiting for a letter."
2. **It goes wrong first.** The viewer feels the problem before anything is
   explained.
3. **Three tries.** Two fail, each for its own reason. Each reason is one part
   of the idea: no bridge is what it needs, nobody home is how it fails.
4. **The question.** One sentence turns the story: "What if we could know all
   this, before the letter leaves?"
5. **The answer, built from what went wrong.** Every part put down now is one
   the viewer already missed.
6. **The name comes last.** The viewer has understood it by then; the name is
   only a word for it.
7. **The third try works**, because of the answer. Let it play with few words.
8. **"Yours may be…"** One look at the viewer's own work: the same picture,
   other words.
9. **End on the first picture, changed.** Ada, her house, and now the letter.

### The sentences

- Join them with **but** and **so**, never with "and then". If two sentences
  can change places, one of them does not belong.
- Never "this is a…" or "it has a…". Say what somebody does, or what happens.
- Words for a child, until the name is given. No term before its picture.
- The voice never reads code aloud, and is quiet when the picture speaks: a
  letter that falls into a river needs no words.
- **"Let's get into directly the concept."** An invented example, "a page wants
  to know who user seven is", was a detour. When the viewer is a programmer,
  start with what they do every day: "One part of an app talks to another."
- **"It is too overwhelming, and too fast."** The voice went from 0.93 to 0.86,
  each sentence says one thing in 3 to 10 words, half a second of quiet follows
  it, and more than a second ends a chapter. A chapter teaches one thing.
- 20 to 28 sentences of 1 to 3 seconds, 60 to 90 seconds in all. A second idea
  is a second lesson.

### The shape of an idea

- Find one place where the idea can happen, that later lessons can grow. **An
  Effect is a way, drawn before anyone goes.** Dots on the ground are the
  plan. It has a good end, a bad end, and a gap where something is needed.
  Running it is the letter that goes along it.
- The same place then tells the next lessons: two ways joined, a way tried
  again from its start, two letters on their way at once, a way back from the
  bad end.
- **A colour is a meaning, in the code and in the scene.** How it ends is
  blue, how it fails is red, what it needs is amber. The hero is ink, and so
  are the dots of its way. All else is quiet, the river too: when it was
  bright, it was the first thing you saw.
- People have no face. Waiting, walking off and a small hop say enough.

### The code

- **"That part is not clear. You need to explain it with code."** Rules were
  tags on cards. Now the contract itself is on the screen from the moment it is
  named until the end, and every idea is a change in it.
- **Say it, change it, use it.** The voice names the change, the code makes it,
  and then a call goes over and shows what it does: `Remove` gets `Denied`.
- One change at a time: a name, then `payload`, then `success`, then `error`.
- To show that one place reaches another, mark both at once.
- Colour in code is for reading: quiet shades by kind of word. The accent is
  the band behind the part that is talked about.
- It comes only when the story needs it: at the plan, never at the start.
- It grows with the picture. First the picture, then its line of code.
- It stands behind the story, and leaves before the big moment.
- At most 6 lines of 44 letters, on the same shot as the story. Going closer
  cut the other half off.
- **A line moves only if most of it stays.** Words that glided out of a line
  that was replaced floated about with holes between them.
- It is real: it compiles, and what is said to fail does fail. Check it with
  `tsc` before the voice is recorded.

- **"That orchestration is kind of a bit clunky."** An empty panel fell, then
  the words came, then it tilted. Now the words are on it when it lands, it
  stands straight, and it stays still until its part of the story is over.
- **"Make it more spacious."** Each snippet has a panel of its own, 2 or 3
  lines, behind the thing it belongs to: the caller's code behind the caller.
  Only a snippet that is the subject itself, such as a contract, may have 7
  lines, alone in the middle.
- To say "only this changes", keep every other panel and block still.

### On the word

- **"While you are speaking, it should animate."** Moves followed the
  sentence, and the voice waited for them: 113 seconds, a third of it silent.
  Each move now happens on the word that names it, and the voice goes on. The
  same story takes 92.
- A block **lands** on its word; starting on it is late, because it still has
  to fall. A trip starts on the verb and ends on the place.
- Lines need an answer in words too. "And the same answer comes back" gives
  the answer a sentence to travel in, instead of a silence.
- Half a second of quiet between chapters, and after the last answer of a step.
- **Sounds say what happened, far below the voice**: a slide for a trip, two
  soft notes for an answer, two low ones for a refusal, small ticks for new
  code, a click when a wire fits. Never one only because something moved.

### When it is about how parts talk

**What is RPC Toolkit?** is the pattern: a flat, upright picture. The two sides
that talk are on top, and the contract is below them, all the time.

- Upright, 9 by 16: names on top, the picture under them, code at the bottom,
  36 letters wide. The last quarter stays empty, for a phone's own buttons.

- **"The camera is at the wrong angle."** The first two versions stood on the
  ground and were seen from above. Now `onWall` hangs everything on a wall, and
  only soft shadows say that it is 3D.
- Tried and disliked: an empty place along the wall for each chapter, with the
  camera sliding between them.
- `User 7 ?` goes over and `Ada` comes back. Then the two sides get their
  names, client and server.
- **The same question comes back in every chapter**, over every bridge. What
  stays the same is what the viewer sees stay the same.
- Say what a thing takes off your hands in one line, such as packing and
  waiting. Its parts are another lesson.
- Things pop in on their word with `appear`, and go with `vanish`. Falling
  makes no sense on a wall.
- A small `press` before a question leaves is its anticipation. Through the
  air it goes in an arc; over a bridge it goes straight.
- The last picture is the first one, with the bridge that was missing.

What the version on the ground taught, and still holds for one:

- Who asks stands left, who answers stands right, each on its own ground. What
  joins them is one piece between the two, and it carries what they say.
- Look from high and straight: `camera.stand({ turn: -1, tilt: 22 })`. Turned
  more, long lines of code run downhill.
- Things written on cards, such as `400` and `undefined`, tell a programmer
  what went wrong before the voice does.
- What is made by hand is grey. The piece that solves it has the colour.
- A card that is read sinks into the ground. When it flew up, it met the
  answer coming down.
- Swap one piece at a time in the same place. Then show them all at once, as
  the last picture.
- Wires stay parallel. Three that fanned out from one corner looked messy.
- Two ideas in one lesson took 92 seconds. It works when the second starts
  where the first one stops being enough. More than that is another lesson.

## Technical

- 60 pictures a second. At 30, a fall is only a few steps.
- What is heard comes later than `AudioContext.currentTime` says. The picture
  follows `getOutputTimestamp`, or landings look early.
- Rendering three films at once took longer than one after another: they share
  one graphics chip.
- three.js 0.187 knows only the first shape of HTML-in-canvas, which Chrome no
  longer has, so `page` makes its own texture.
- Safari asks a server for parts of a video. A server that ignores `Range`
  cannot play one there.
- Many soft lamps each draw their own edge below an overhang, so a roof ends at
  its walls.
- `tsx` adds helpers to functions it compiles. A function put into a page as
  text then fails there, as the theme script did. Node runs the scripts
  without it.

### Keeping an exchange readable

- Repeatedly squeezing the client and server made them look like they were
  squinting. Keep both still. Pause the message in the middle long enough to
  read it, and let it arrive before the reply leaves.
- **"We don't need that bouncy nature."** Things that lean into a move and rock
  back suit wood on a table, not messages. Use `linger` and `lean: false`.
  Going, stopping and going again also reads as a jerk: slow down, never stop.
- **"Some weird blueish colour."** Never tint the wall. It stays neutral: light
  grey, or nearly black. Colour belongs to the things on it: blue for the
  client and its questions, teal for the server and its answers, red for a
  failure.
- **"More like a shadow rather than a 3D."** A thin plate seen from the front
  shows only its shadow. Give a thing real depth, turn it about 24 degrees so
  that its side and top show, and round its edges so they catch the light. The
  camera still looks straight ahead. Keep things close to the wall: far from it,
  the shadow is louder than the thing.
- **"The text isn't looking great."** Text fades; growing from nothing smears
  it. Titles are heavier and tighter than the rest, and ink is nearly black.
- Dark means nearly black, for the room only. **What is white on light is matte
  silver on dark, never dark itself**: dark blocks in a dark room lose their
  shape and their shadows. What is printed on silver is dark, code included.
  Keep the silver neutral: a little blue looks lilac, a little yellow beige.
- Colours are deeper on dark than on light, or they glare. The frame of a web
  page stays dark: a light one shouts louder than the page.
- Keep the surrounding code legible when marking a line. A viewer needs to
  compare the group rule with the exception inside it.

## A conversation on a stage

This is how a film that teaches is made now. `apps/films/films/things/stage.ts`
holds it, and both demos use it. It replaces the river and house, and the
client and server with their panel.

- **"Too overwhelming, with shapes in different forms."** There is one shape: a
  soft block with a word on it. The word says what it is. No houses, people,
  icons, rails or panels.
- **"It doesn't feel spacious, it doesn't feel like a stage."** One floor without
  an end, one lamp, a camera that stands still, and at most three blocks. The
  lower third stays empty.
- **"It should be more like a conversation."** A second voice asks what the
  viewer would ask, and its question is the headline until the next one. The
  first voice answers in short lines. One question is one idea.
- Blocks are plain. What moves has the colour: blue, or red when it fails.
- Things rise out of the floor and sink back into it. That is an entrance
  without growing, falling or fading, and the shadow comes by itself.
- Three speeds. Arriving is ease-out, one second. Crossing is ease-in-out, two
  seconds, slow in the middle. Leaving is six tenths. Text fades.
- Code stands in the air in ink and grey, on the same left margin as the
  headline. What is talked about stays, the rest is dimmed. No band behind it.
- On a light stage the floor is greyer than the blocks, or their tops are lost.

## Choosing a way to tell it

- A board of still pictures, each showing one way to draw an idea, was tried
  and disliked, all 29 of them: dominoes, blocks out of a drawing, layers, a
  button, lifted code lines, a turning card, icons. A picture of an idea is not
  a story. Show choices as films of 10 to 20 seconds, with a script.
- Voices: only female ones were offered, and male ones were asked for,
  Google's Gemini above all.
- Then six short stories were shown, in `apps/films/films/stories/`. Loved:
  one line, the marble run, and "you are the message", for its 3D look. The
  other three got no word.
- What was missing: camera moves like in the cinema. Follow the line, go
  inside, come out somewhere else, with no cut.
- One film should not use one form only. Join them into one journey: a line
  leads through a small city, things pop up on the way, and a place such as
  the marble run is one stop. Some water. Still minimal.

## A launch film

- **The first one was disliked**: a red line ran from a computer through water
  and a city. "The thread feels like you just put it for the sake of putting
  it." Nothing may be there that the story does not need.
- Agree on the story first: a hook, and steps that each cause the next, as key
  pictures with the line that is said. Then voices to choose from. Then the film.
- **"White, as if somewhere in heaven, with smooth shadows."** White things on
  white, soft shade, faint clouds. Only the screens have colour, and the one
  colourful picture comes at the reward.
- **"Real screen recordings, nicely shown."** Use the real app on devices that
  look real, with test data. Slow the page's animations ten times, take sharp
  pictures, and play them back at normal speed. Every change on a screen has a
  touch that causes it.
- Kokoro voices were called really bad. Gemini's Iapetus was chosen, for a
  soothing tone.
- One world and no cut. Things stay where they are, and the camera and the phone
  travel. Before a render, look at a sheet with a picture for each second:
  overshoot and things passing through the camera show there.

### The second round

- **"Too much movement. Cinematic movement should only happen once."** One big
  move near the start. After that the camera rests, and what changes, changes on
  the stage: the light, a train, a device that rises.
- **"It doesn't tell the problem, and it doesn't explain the solution."** Start
  with what is wrong in the viewer's day, then what Connect does about it.
- **No metaphors.** A house that stood for a computer, and a city that stood for
  software, were dropped before they were finished: "it feels like moving away
  from the problem", and it "only confuses people more". A computer is a
  computer. The visuals may be exotic, the meaning may not.
- All white felt calm, but not like a great scene. A place does: a home, a town,
  a train.
- **The look that was loved is a miniature diorama**, a model village: real
  proportions, matte painted wood and clay, terracotta, sage, ochre and dark
  teal under a cream sky, haze, one low sun, a little blur. "It feels more real
  life touch." Preferred over a puffy cartoon look.
- Colour does not mean many colours: "don't keep sprinkling colours". Few and
  rich, with large calm areas.
- **"The laptop looks as big as a train, which is weird."** Everything in a place
  has its true size, on one scale. The camera goes close to show a laptop, and
  far back to show the town. There the computer is only a lit window with a
  small label above it. A screen to read is held close to the camera, before a
  blurred town.
