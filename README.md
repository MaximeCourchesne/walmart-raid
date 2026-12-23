# walmart-raid

Open [public/index.html](public/index.html) directly in a WebGL-enabled browser to play the offline 3D solo prototype. No install is needed. The four-minute clock starts on your first move or action. Clear the store or bank as much as you can before time runs out.

The store spans about 72 × 49 metres. Press **Tab** for the department map. The long grocery aisles lead to the refrigerated back wall. Household goods are on the left and personal care is on the right. Look for the green **Caisse** pad between lanes 6 and 7.

Grab the cart on the right with **E**, push it to Bijouterie and press **B** next to a watch. Deliver the cart to the green **Caisse** pad to bank its contents. The cart holds four objects. A heavy load changes the handling and a hard collision can eject an item. Fragile items can lose value on impact.

The guard patrols the store and chases you when you take merchandise. When he grabs your item, tap **E** repeatedly while backing away. Losing the struggle stuns you. The guard can also steal from the cart. Knock him down with **R** before he returns the goods. The bat at Sports gives five stronger hits, and drinks beside the checkouts grant a short speed boost. You can disable the guard in the lab.

| Control | Action |
| --- | --- |
| WASD or arrow keys | Move and aim relative to the camera |
| Drag | Orbit the camera |
| Scroll wheel | Zoom |
| C | Reset camera |
| Shift | Sprint |
| Space | Jump |
| E | Grab or drop |
| F | Throw in the last movement direction |
| B | Load a nearby item while pushing a cart, stow a held item, or unload with empty hands |
| R | Strike using fists or the equipped bat |
| Tab | Toggle the store map. Yellow is the player, red is the guard and green is the exit |
| Esc or P | Pause or restart from the menu |
| M | Toggle sound |
| L | Open the solo lab |

On touchscreens, drag the stick farther to sprint. Release sprint before a tight turn. Repeated full-speed reversals can knock you down. In the lab, **Instabilité** controls body sway, momentum and balance from 0 to 2. The default of 1.4 keeps a steady running stride and exaggerated reactions on hard turns. Set it to 2 for exaggerated movement even in a straight line. You can also edit the held item or the nearest one, spawn a new item, or change the other simulation settings. Resetting the round keeps your physics settings.

Open [tests.html](tests.html) in a browser to run the simulation checks. The fixed-step simulation in `public/game.js` uses simplified collision shapes, height, gravity, angular inertia and spring grips. The character models simulate loose joints on knockdown. The simulation uses a single body collider for each character. The store, character and props are generated in `public/store.js` and `public/models.js`. Camera and input live in `public/view.js` and `public/main.js`.

The offline build includes [Three.js r160](https://github.com/mrdoob/three.js/tree/r160) and its Reflector helper, adapted for classic scripts and an 8-bit reflection target. See [the MIT license](public/vendor/three.LICENSE).

##### Deployed site: https://walmart-raid.maxime-samuel-wingman.workers.dev


##### Run locally

```shell
npx --yes wrangler@4 dev --port 8787
```

##### Deploy to Cloudflare

1. Log in to your own Cloudflare account:

   ```shell
   npx --yes wrangler@4 login
   ```

2. Check that you are logged in to the right account:

   ```shell
   npx --yes wrangler@4 whoami
   ```

3. Deploy:

   ```shell
   npx --yes wrangler@4 deploy
   ```