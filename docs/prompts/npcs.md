# NPC portraits

The 30 NPC names are in `server/npc.ts`, and their pictures in `public/art/npcs`. Every game shares them, and an NPC's personality at the table is drawn afresh each time one sits down, so the portraits show who someone is and never how they bet.

**28 of 30 portraits are approved and saved.** Abe and Bea still need new portraits. The 11 prompts below use casual clothes to balance the dressier outfits in the original set. Day jobs appear only in the tables to keep the portraits free of costumes.

Each prompt is complete: paste one block and nothing else. They describe the look of hand-painted Japanese animated films without naming a studio, which some image models refuse.

## Making them match

1. Give the model a finished picture whose style you like, such as **Kenji**, with every prompt.
2. Add: "Match the reference's drawing style, line weight, shading and framing exactly. Do not copy its person or clothes."
3. Look at each one at 32 pixels as well as full size. If you can't tell who it is, ask for a simpler shape and fewer details.
4. If the model has a separate box for what to leave out, use: `text, letters, watermark, border, photo, 3D render, glossy, chibi, sparkling oversized eyes, hands, extra people, child, teenager, uniform, costume, apron, work clothes, tools, suit, blazer, tie`

Save them square, 512 pixels or larger, named in lower case: `rosa.png`, `abe.png`. A numbered NPC ("Gus 3") can use the same picture as the name without its number.

## New portrait prompts

Cy, Faye, Gus, Ike, Noor, Otis, Pearl, Rosa and Tilly were approved in this round. The prompts for Abe and Bea describe the rejected drafts.

| Name | Profile | Wearing | Background |
|---|---|---|---|
| Rosa | Florist, 50s. Can spot a tall tale by the second sentence | A plum crewneck T-shirt, a butter-yellow headband and small gold hoops | Pale apricot |
| Gus | Baker, 50s. Always saves the best loaf for a friend | A faded blue zip-up hoodie over a cream T-shirt | Warm marigold |
| Bea | Librarian, about 60. Knows the punchline and lets you finish anyway | A navy T-shirt with a wide boat neck and cherry-red cat-eye glasses | Pale mint |
| Otis | Elevator operator, 50s. Remembers everyone’s floor | A black track jacket with cream shoulder stripes and a turned-up collar over a cream T-shirt | Powder blue |
| Abe | Tailor, 50s. Notices a crooked hem from across the room | A deep teal pullover hoodie with the hood down and broad ivory drawstrings | Dusty coral |
| Tilly | Umbrella mender, 50s. Her laugh carries half a block | A plain black crewneck T-shirt, a gold septum ring and daisy earrings. A black rose tattoo peeks above the collar | Cornflower blue |
| Cy | Bicycle courier, late 20s. Turns every errand into a race | A violet track jacket unzipped over a white T-shirt and a single silver ear stud | Light lime green |
| Noor | Astronomer, 30s. Often loses her train of thought at dusk | A rust-red pullover hoodie with the hood down and cream drawstrings | Pale honey |
| Ike | Retired boxer, 50s. Speaks so softly that everyone leans in | A seafoam green T-shirt with dark green binding around the neck | Burnt sienna |
| Pearl | Opera singer, 50s. Makes an entrance even on her day off | A midnight blue velour track jacket with a high collar, large turquoise disc earrings and a fine gold chain | Soft shell pink |
| Faye | Tea shop owner, 40s. Keeps a table free for an unnamed regular | A pale peach zip-up hoodie over a forest green T-shirt and a jade barrette | Smoky violet |

### Rosa

```text
Square character portrait, hand-painted in the look of a classic 1980s and 1990s Japanese animated feature film: thin, clean pencil-like outlines, soft two-tone cel shading, a simple rounded face with a small nose and warm, expressive eyes. Gouache and watercolor texture, gentle afternoon light, a quiet, nostalgic mood.

Rosa is a woman in her fifties with warm brown skin and a heart-shaped face. A wide butter-yellow headband sweeps her short black curls back from her forehead. She tips her chin down, looking up at you with a crooked smile and one deep dimple. She wears a plum crewneck T-shirt and small gold hoops.

A plain pale apricot background with a faint watercolor wash and no scenery.

One adult, head and shoulders only, facing the viewer in a slight three-quarter turn, with the collar and upper chest visible so the outfit reads. The face is large and centered, filling about 55% of the height, with everything important inside a centered circle so it can be cropped round. A bold, simple silhouette that still reads at 32 pixels. An original character, not from any existing film. Relaxed, ordinary clothes only: no suit, blazer, tie, uniform, costume, work clothes or tools. No winking. No text, letters, logos, border, hands, cards, chips or extra people.
```

### Gus

```text
Square character portrait, hand-painted in the look of a classic 1980s and 1990s Japanese animated feature film: thin, clean pencil-like outlines, soft two-tone cel shading, a simple rounded face with a small nose and warm, expressive eyes. Gouache and watercolor texture, gentle afternoon light, a quiet, nostalgic mood.

Gus is a stocky man in his fifties with fair skin, rosy cheeks and a bald crown. A short cinnamon beard follows the curve of his jaw. His cheeks lift with a warm, closed-mouth smile beneath his moustache. He wears a faded blue zip-up hoodie over a cream T-shirt.

A plain warm marigold background with a faint watercolor wash and no scenery.

One adult, head and shoulders only, facing the viewer in a slight three-quarter turn, with the collar and upper chest visible so the outfit reads. The face is large and centered, filling about 55% of the height, with everything important inside a centered circle so it can be cropped round. A bold, simple silhouette that still reads at 32 pixels. An original character, not from any existing film. Relaxed, ordinary clothes only: no suit, blazer, tie, uniform, costume, work clothes or tools. No winking. No text, letters, logos, border, hands, cards, chips or extra people.
```

### Bea

```text
Square character portrait, hand-painted in the look of a classic 1980s and 1990s Japanese animated feature film: thin, clean pencil-like outlines, soft two-tone cel shading, a simple rounded face with a small nose and warm, expressive eyes. Gouache and watercolor texture, gentle afternoon light, a quiet, nostalgic mood.

Bea is a small woman of about sixty with fair skin and a neat cap of silver hair cut to a point just in front of each ear. She peers over the top of cherry-red cat-eye glasses. Her lips are pressed together to keep a laugh in. She wears a navy T-shirt with a wide boat neck.

A plain pale mint background with a faint watercolor wash and no scenery.

One adult, head and shoulders only, facing the viewer in a slight three-quarter turn, with the collar and upper chest visible so the outfit reads. The face is large and centered, filling about 55% of the height, with everything important inside a centered circle so it can be cropped round. A bold, simple silhouette that still reads at 32 pixels. An original character, not from any existing film. Relaxed, ordinary clothes only: no suit, blazer, tie, uniform, costume, work clothes or tools. No winking. No text, letters, logos, border, hands, cards, chips or extra people.
```

### Otis

```text
Square character portrait, hand-painted in the look of a classic 1980s and 1990s Japanese animated feature film: thin, clean pencil-like outlines, soft two-tone cel shading, a simple rounded face with a small nose and warm, expressive eyes. Gouache and watercolor texture, gentle afternoon light, a quiet, nostalgic mood.

Otis is a man in his late fifties with deep warm brown skin, a long face, a gently rounded nose and a clean-shaven jaw. Short dark locs sweep to one side, with gray at the temples and a single charcoal-gray loc curling forward over his left temple. He holds his head straight and gives you a small smile of recognition. He wears a black track jacket with a cream stripe across each shoulder and the collar turned up over a cream T-shirt.

A plain powder blue background with a faint watercolor wash and no scenery.

One adult, head and shoulders only, facing the viewer in a slight three-quarter turn, with the collar and upper chest visible so the outfit reads. The face is large and centered, filling about 55% of the height, with everything important inside a centered circle so it can be cropped round. A bold, simple silhouette that still reads at 32 pixels. An original character, not from any existing film. Relaxed, ordinary clothes only: no suit, blazer, tie, uniform, costume, work clothes or tools. No winking. No text, letters, logos, border, hands, cards, chips or extra people.
```

### Abe

```text
Square character portrait, hand-painted in the look of a classic 1980s and 1990s Japanese animated feature film: thin, clean pencil-like outlines, soft two-tone cel shading, a simple rounded face with a small nose and warm, expressive eyes. Gouache and watercolor texture, gentle afternoon light, a quiet, nostalgic mood.

Abe is a lean man in his fifties with pale olive skin and a long, straight nose. A thick wave of dark hair falls forward over one brow, silver at the sides. He tilts his head as if checking whether something hangs straight, both eyes fully open and the corner of his mouth curling up. He wears a deep teal pullover hoodie with the hood down and broad ivory drawstrings.

A plain dusty coral background with a faint watercolor wash and no scenery.

One adult, head and shoulders only, facing the viewer in a slight three-quarter turn, with the collar and upper chest visible so the outfit reads. The face is large and centered, filling about 55% of the height, with everything important inside a centered circle so it can be cropped round. A bold, simple silhouette that still reads at 32 pixels. An original character, not from any existing film. Relaxed, ordinary clothes only: no suit, blazer, tie, uniform, costume, work clothes or tools. No winking. No text, letters, logos, border, hands, cards, chips or extra people.
```

### Tilly

```text
Square character portrait, hand-painted in the look of a classic 1980s and 1990s Japanese animated feature film: thin, clean pencil-like outlines, soft two-tone cel shading, a simple rounded face with a small nose and warm, expressive eyes. Gouache and watercolor texture, gentle afternoon light, a quiet, nostalgic mood.

Tilly is a woman in her fifties with freckles across her cheeks and nose. Her deep teal hair falls in a short, blunt fringe and two thick braids that curl forward over her shoulders. She lifts her chin a little, both brown eyes open, with a warm, closed-mouth smile. She wears a small gold septum ring, daisy earrings and a plain black crewneck T-shirt. Only the top of a black-ink American traditional rose tattoo and a few symmetrical leaf tips peek above the collar. The shirt hides the rest of the tattoo.

A plain cornflower blue background with a faint watercolor wash and no scenery.

One adult, head and shoulders only, facing the viewer in a slight three-quarter turn, with the collar and upper chest visible so the outfit reads. The face is large and centered, filling about 55% of the height, with everything important inside a centered circle so it can be cropped round. A bold, simple silhouette that still reads at 32 pixels. An original character, not from any existing film. Relaxed, ordinary clothes only: no suit, blazer, tie, uniform, costume, work clothes or tools. No winking. No text, letters, logos, border, hands, cards, chips or extra people.
```

### Cy

```text
Square character portrait, hand-painted in the look of a classic 1980s and 1990s Japanese animated feature film: thin, clean pencil-like outlines, soft two-tone cel shading, a simple rounded face with a small nose and warm, expressive eyes. Gouache and watercolor texture, gentle afternoon light, a quiet, nostalgic mood.

Cy is a man in his late twenties with dark brown skin, high cheekbones and a short crop of tightly curled hair bleached pale gold on top. His dark eyebrows are thick and straight. He leans forward a touch, chin out, with a wide, lopsided grin. He wears a violet track jacket unzipped over a white T-shirt and a single silver ear stud.

A plain light lime green background with a faint watercolor wash and no scenery.

One adult, head and shoulders only, facing the viewer in a slight three-quarter turn, with the collar and upper chest visible so the outfit reads. The face is large and centered, filling about 55% of the height, with everything important inside a centered circle so it can be cropped round. A bold, simple silhouette that still reads at 32 pixels. An original character, not from any existing film. Relaxed, ordinary clothes only: no suit, blazer, tie, uniform, costume, work clothes or tools. No winking. No text, letters, logos, border, hands, cards, chips or extra people.
```

### Noor

```text
Square character portrait, hand-painted in the look of a classic 1980s and 1990s Japanese animated feature film: thin, clean pencil-like outlines, soft two-tone cel shading, a simple rounded face with a small nose and warm, expressive eyes. Gouache and watercolor texture, gentle afternoon light, a quiet, nostalgic mood.

Noor is a woman in her thirties with warm tan skin, full cheeks and large brown eyes. Her dark brown hair falls in soft waves to her shoulders, tucked behind one ear. Her eyes drift just above the viewer and her lips part in a quiet smile, as if she has spotted the first light in the evening sky. She wears a rust-red pullover hoodie with the hood down and cream drawstrings.

A plain pale honey background with a faint watercolor wash and no scenery.

One adult, head and shoulders only, facing the viewer in a slight three-quarter turn, with the collar and upper chest visible so the outfit reads. The face is large and centered, filling about 55% of the height, with everything important inside a centered circle so it can be cropped round. A bold, simple silhouette that still reads at 32 pixels. An original character, not from any existing film. Relaxed, ordinary clothes only: no suit, blazer, tie, uniform, costume, work clothes or tools. No winking. No text, letters, logos, border, hands, cards, chips or extra people.
```

### Ike

```text
Square character portrait, hand-painted in the look of a classic 1980s and 1990s Japanese animated feature film: thin, clean pencil-like outlines, soft two-tone cel shading, a simple rounded face with a small nose and warm, expressive eyes. Gouache and watercolor texture, gentle afternoon light, a quiet, nostalgic mood.

Ike is a broad-shouldered man in his fifties with dark brown skin, a shaved head and a broad nose that bends a little to the left. A thin black pencil moustache follows his upper lip. He tucks his chin toward one shoulder and looks at you with soft eyes and a shy, closed-mouth smile. He wears a seafoam green T-shirt with dark green binding around the neck.

A plain burnt sienna background with a faint watercolor wash and no scenery.

One adult, head and shoulders only, facing the viewer in a slight three-quarter turn, with the collar and upper chest visible so the outfit reads. The face is large and centered, filling about 55% of the height, with everything important inside a centered circle so it can be cropped round. A bold, simple silhouette that still reads at 32 pixels. An original character, not from any existing film. Relaxed, ordinary clothes only: no suit, blazer, tie, uniform, costume, work clothes or tools. No winking. No text, letters, logos, border, hands, cards, chips or extra people.
```

### Pearl

```text
Square character portrait, hand-painted in the look of a classic 1980s and 1990s Japanese animated feature film: thin, clean pencil-like outlines, soft two-tone cel shading, a simple rounded face with a small nose and warm, expressive eyes. Gouache and watercolor texture, gentle afternoon light, a quiet, nostalgic mood.

Pearl is a woman in her fifties with deep brown skin and close-cropped silver curls. She wears bold, round turquoise earrings that frame her jaw. Her chin is high, one brow arches and her berry-red lips form a small, pleased smile, as if she can still hear the applause. A fine gold chain rests at her collarbones inside the open, high collar of her midnight blue velour track jacket.

A plain soft shell pink background with a faint watercolor wash and no scenery.

One adult, head and shoulders only, facing the viewer in a slight three-quarter turn, with the collar and upper chest visible so the outfit reads. The face is large and centered, filling about 55% of the height, with everything important inside a centered circle so it can be cropped round. A bold, simple silhouette that still reads at 32 pixels. An original character, not from any existing film. Relaxed, ordinary clothes only: no suit, blazer, tie, uniform, costume, work clothes or tools. No winking. No text, letters, logos, border, hands, cards, chips or extra people.
```

### Faye

```text
Square character portrait, hand-painted in the look of a classic 1980s and 1990s Japanese animated feature film: thin, clean pencil-like outlines, soft two-tone cel shading, a simple rounded face with a small nose and warm, expressive eyes. Gouache and watercolor texture, gentle afternoon light, a quiet, nostalgic mood.

Faye is a woman in her forties with pale skin, a tapered chin and dark hazel eyes. Her straight auburn hair falls to her shoulders, parted far to one side and pinned back over one ear with a broad jade barrette. She glances sideways with a tiny, conspiratorial smile. She wears a pale peach zip-up hoodie over a forest green T-shirt.

A plain smoky violet background with a faint watercolor wash and no scenery.

One adult, head and shoulders only, facing the viewer in a slight three-quarter turn, with the collar and upper chest visible so the outfit reads. The face is large and centered, filling about 55% of the height, with everything important inside a centered circle so it can be cropped round. A bold, simple silhouette that still reads at 32 pixels. An original character, not from any existing film. Relaxed, ordinary clothes only: no suit, blazer, tie, uniform, costume, work clothes or tools. No winking. No text, letters, logos, border, hands, cards, chips or extra people.
```

## Original 19 portraits

What each picture was asked for, in case one has to be made again in the same style.

| Name | Profile | Who | Wearing | Background |
|---|---|---|---|---|
| Lou | Retired trumpet player, 70s. Smooth, unhurried | A man in his seventies with deep brown skin, a neat white moustache, laugh lines and crinkled, smiling eyes | A cream dinner jacket over a black open-collared shirt, a crimson pocket square and a charcoal pork pie hat tilted back | Deep midnight blue |
| Priya | Clockmaker, 30s. Precise, dry humor | A woman in her thirties with brown skin, one long black braid over her shoulder and one eyebrow slightly raised | A cobalt blue silk blouse, a fine gold chain and small gold ear studs | Saffron yellow |
| Dmitri | Lighthouse keeper, 60s. Quiet, steady | A man in his sixties with weathered pale skin, an enormous gray beard, bushy eyebrows and calm eyes | A brown corduroy blazer over a plain cream crewneck T-shirt | Stormy steel blue |
| June | Beekeeper, 40s. Sunny, chats to everyone | A woman in her forties with fair, heavily freckled skin, strawberry blonde hair in a loose side ponytail and an open smile | A light denim jacket over a sunny yellow dress, with small gold hoop earrings | Fresh meadow green |
| Theo | Bookshop owner, 30s. Kindly, distracted | A man in his thirties with olive skin, a big mop of messy brown curls, round wire glasses slipping down his nose and a faraway, kindly look | A slightly rumpled rust corduroy jacket over a cream crewneck sweater | Sage green |
| Marisol | Streetcar driver, 30s. Confident, quick | A woman in her thirties with tan skin, a sharp black chin-length bob, red lipstick and a confident grin | A teal satin halter-neck jumpsuit and big gold hoop earrings | Warm terracotta |
| Hank | Ferry mechanic, 50s. Dry, patient | A man in his fifties with sun-reddened light skin, a square jaw, gray stubble, swept-back gray hair and a dry, patient look | A dark red western shirt with pearl snaps, open at the collar, under a worn-in denim jacket | Pale wheat |
| Ines | Mail pilot, 40s. Fearless | A woman in her forties with light olive skin, short windblown auburn hair and a fearless, crooked smile | A soft brown leather jacket over a plain white T-shirt, with sunglasses hooked on the collar | Clear sky blue |
| Kenji | Radio repairer, 40s. Easygoing night owl | A man in his forties of Japanese descent with short salt-and-pepper hair standing up at the back, tired kind eyes and a small amused smile | A rust orange retro bowling shirt with cream panels, worn open over a white T-shirt | Muted teal |
| Nadia | Cellist, 30s. Cool, hard to read | A woman in her thirties with light skin, a dark plum bob with blunt bangs, a small beauty mark and a cool, steady gaze | A sleek black high-necked sleeveless dress and long silver teardrop earrings | Pale violet |
| Sal | Ice cream seller, 50s. A showman | A man in his fifties with olive skin, slicked-back black hair graying at the temples, a pencil-thin moustache and a theatrical smile | A raspberry silk shirt open at the collar, a thin gold chain and a cream blazer | Pistachio green |
| Wren | Birdwatcher, late 20s. Shy, easily delighted | A person in their late twenties with light brown skin, short feathery chestnut hair sticking out in tufts and a hushed, delighted look | An oversized mustard cardigan over a navy striped T-shirt, with a tiny enamel bird pin | Pale duck-egg blue |
| Luz | Lamplighter, 30s. Serene, glowing | A woman in her thirties with deep golden brown skin, long loose wavy black hair and a serene smile | An amber silk evening dress with fluttery sleeves and delicate gold drop earrings | Dusky indigo |
| Mo | Barge cook, 40s. A gentle giant | A very large, gentle man in his forties with medium brown skin, a very round face, a short black beard and a bashful smile | A sunflower yellow knitted beanie and a soft cream knit polo shirt buttoned to the top | Soft tomato red |
| Rafa | Fruit seller, 30s. Relaxed, everyone's friend | A man in his thirties with sun-browned skin, sun-bleached dark curls loosely tied back and a huge, easy grin | A leaf green tropical-print shirt open over a white tank top, with a simple shell necklace | Bright tangerine |
| Edie | Retired racing driver, 70s. Daring | A woman in her seventies with light, sun-lined skin, a sleek silver bob and a daring smirk | A crisp white pantsuit jacket, a patterned silk neck scarf and large white-framed sunglasses pushed up on her head | Racing green |
| Vern | Gardener, 70s. Slow, contented | A man in his seventies with leathery tan skin, a long thin face, big ears, wispy white hair combed over and a slow, contented smile | A brown shawl-collar cardigan over a green checked shirt buttoned to the top, with a bolo tie | Pale primrose yellow |
| Lena | Deep-sea diver, 30s. Calm, curious | A woman in her thirties with freckled fair skin, cropped white-blonde hair and a calm, curious look | A relaxed navy blazer over a plain white T-shirt, coral lipstick and one small gold starfish earring | Aquamarine |
| Dex | Inventor, late 20s. Excitable | A man in his late twenties with light brown skin, spiky black hair and wide, excited eyes | A navy bomber jacket over a bright turquoise T-shirt, with round yellow-tinted glasses pushed up into his hair | Burnt copper |
