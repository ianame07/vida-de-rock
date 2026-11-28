// Escreve os prompts dos fundos dos locais vistos por dentro (um por tipo de local).
// Uso: node tools/art-src/places/build-prompts.mjs   → <tipo>_prompt.txt ao lado deste arquivo
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = path.dirname(fileURLToPath(import.meta.url));

const head = (name, exit) => `Use your image generation tool to produce ONE image, then save it in the current directory as ${name}.png. Do not modify any other file.

Attached image: style_room.png — a scene from our game (the player bedroom, side view). Match its pixel-art style EXACTLY: chunky retro pixel art, flat colors, dark brown/near-black outlines, warm palette, same flat side-on camera (we look straight at the back wall, the floor is a band at the bottom), same scale of furniture and doors (a door is about 30% of the image height).

Output: ONE landscape image, 1536x1024 pixels. NO text, NO letters, NO numbers, NO logos, NO UI. NO people and NO characters anywhere (the game draws the player on top).

Composition rules (very important, the game walks a character across this scene):
- The line where the back wall meets the floor is perfectly horizontal at about 64% of the image height, across the whole width.
- Everything below that line is floor. Furniture and equipment stand against the back wall with their feet between 64% and 70% of the height. The floor band from 72% of the height down to the bottom edge must stay EMPTY (only the floor pattern, maybe a mat or painted lines), because the character walks there.
- At the far LEFT, against the back wall, there is the EXIT: ${exit}. It occupies roughly x from 2% to 13% of the width, from 36% to 64% of the height, same size and position as the door in style_room.png.
- Nothing important in the top 9% and bottom 9% of the image (they get cropped).
- The scene fills the whole image edge to edge, no frame, no vignette, no black bars.

Scene: `;

const scenes = {
  academia: ['a glass double door with a dark metal frame and a green exit light above it (no letters)',
    'the inside of a modern neighborhood gym (academia). Dark charcoal upper wall with a yellow stripe, a long wall mirror, a rubber gym floor in dark gray with yellow lane lines. Along the back wall from left to right: a water cooler, a rack of colorful dumbbells, a weight bench with a barbell, a squat rack with plates, two treadmills side by side, a punching bag hanging from the ceiling, and a potted plant. A big dumbbell-shaped yellow sign on the wall. Warm yellow ceiling lights.'],
  lanchonete: ['a red wooden door with a round window and a small bell above it',
    'the inside of a cozy Brazilian snack bar (lanchonete). Cream tiled wall with a red stripe, black-and-white checkered floor. Along the back wall from left to right: a jukebox, a long counter with a red-and-white striped awning above it, a glass display with burgers and pastries, a soda fountain, a coffee machine, round red stools in front of the counter, then a booth with a red sofa and a table with a burger and a milkshake, and a potted plant. A menu board on the wall with only little food icons (burger, fries, drink), no letters. Warm hanging lamps.'],
  skate: ['an open metal gate in a low concrete wall, with a street lamp beside it',
    'an outdoor skate park (pista de skate) on a sunny late afternoon, seen from the side. The back is a long concrete wall covered with colorful abstract graffiti (shapes and swirls only, no letters), with treetops, palm trees, orange tile roofs and apartment buildings with blue water tanks visible above the wall under a warm sky. Against the wall from left to right: a bench, a quarter-pipe ramp, a grind rail, a low funbox with stairs, a taller half-pipe section, a trash can and a drinking fountain. The floor is smooth light concrete with a few painted lines.'],
  show: ['a backstage metal door with a green exit light above it (no letters), next to a stack of flight cases',
    'a concert stage at night, seen from the audience area in front of it. The back is a big stage with a metal roof truss, purple and yellow spotlights shining down, a black backdrop curtain, big speaker stacks on both sides, a drum kit on a riser in the middle, two guitar amplifiers, three microphone stands, monitor wedges at the stage front, and cables. The floor in front (the bottom band) is dark paved ground of the square.'],
};

for (const [name, [exit, scene]] of Object.entries(scenes)) fs.writeFileSync(path.join(DIR, `${name}_prompt.txt`), head(name, exit) + scene + '\n');
