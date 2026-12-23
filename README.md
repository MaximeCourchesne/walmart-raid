# walmart-raid

Open [public/index.html](public/index.html) directly in a WebGL-enabled browser to play the offline 3D solo prototype. No install is needed. The four-minute clock starts on your first move or action. Clear the store or bank as much as you can before time runs out.

The store spans about 72 × 49 metres. Press **Tab** for the department map. The long grocery aisles lead to the refrigerated back wall. Household goods are on the left and personal care is on the right. Look for the green **Caisse** pad between lanes 6 and 7.

Grab the cart on the right with **E**, push it to Bijouterie and press **B** next to a watch. Deliver the cart to the green **Caisse** pad to bank its contents. The cart holds four objects. A heavy load changes the handling and a hard collision can eject an item. Fragile items can lose value on impact.

Three guards patrol the store and chase you when you take merchandise. When a guard grabs your item, tap **E** repeatedly while backing away. Losing the struggle stuns you. A guard can also steal from the cart. Knock the guard down with **R** before the goods go back. The bat at Sports gives five stronger hits, and drinks beside the checkouts grant a short speed boost.

Press **T** to challenge the nearest available guard to a 30-second fistfight. The others step back. Use **R** to punch and **V** just before impact to parry. Punch immediately after a successful parry for double damage. Win to knock the guard out for 12 seconds. Press **T** again to cancel. This is a solo fight against the computer.

### Chaos mode

Chaos starts enabled. Sprint straight into a fixture with a running start, ram it with a loaded cart, or break it with two punches or one bat swing. Knocked-over displays scatter their merchandise. Hard impacts can destroy loot and spill carts. The store has 408 destructible sections covering the tiled floor, walls, lighting and roof. Broken tiles disable traps. The concrete foundation, low boundary and green cash-out zone stay playable.

Walk over the orange cannon to refill eight rounds and three grenades. Press **G** to shoot in the direction you face. Press **H** to throw a bouncing grenade. It explodes after 1.4 seconds, on contact with a cannon round or in a chain reaction. Get clear of the blast.

Fire spreads faster along stocked shelves. It destroys fixtures, burns loose goods and knocks people back. Grenades can ignite new fires. Look for orange areas on the map and press **X** to put out fires within six metres. The extinguisher recharges in five seconds. Disable fire independently in the lab.

Walk over glowing power-ups to combine them. **Aimant** pulls merchandise toward you and loads a held cart. **Séisme** causes a shockwave when you land after a jump. **Titan** lets you plough through fixtures and deliver a heavy punch. The pickups return after 30 seconds.

Jump over floor springs, soap and charging floor scrubbers. Scrubbers mark their path before charging. Hit one to send it flying, or strike it again while it's stunned to dismantle it. Press **Q** to leave a six-second sound lure, then step aside. It takes 14 seconds to recharge.

Three incidents trigger a 12-second liquidation. Scrubbers swarm, traps recharge faster and cash-outs pay double. On the first liquidation the overhead sign falls onto the marked red area after three seconds. Open the lab with **L** to disable chaos. Restart the round to rebuild the store.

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
| Q | Drop a scrubber lure |
| G / H | Fire the cannon or throw a grenade |
| X | Use the extinguisher |
| T / V | Start or cancel a duel, or parry during one |
| Tab | Toggle the map. Yellow marks the player, red marks guards and green marks the exit |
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
