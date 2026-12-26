# Features

| Feature            | What the player does                                      | Main code                                         |
| ------------------ | --------------------------------------------------------- | ------------------------------------------------- |
| Snow ground        | Sweep and dig                                             | `src/snow`, `src/interactions/play.ts`            |
| Snowballs, snowmen | Roll, throw and stack                                     | `src/physics/playground.ts`                       |
| Car and bus        | Wave along a row of balls (on touch, wait), or **+** menu | `src/creations/ride.ts`, `src/rendering/rides.ts` |
| Reindeer sleigh    | Pick it in the **+** menu and fly with the arrows         | `src/creations/ride.ts`                           |
| Igloo              | Pile up snowballs                                         | `src/creations/igloo.ts`                          |
| Christmas tree     | Use the **+** menu, or stack a pile of 3, 2 and 1 balls   | `src/creations/tree.ts`                           |
| New Year wish      | Type or dictate, then send                                | `src/ui/wish.ts`, `src/rendering/wish.ts`         |
| Music and Santa    | Press the music button. A Santa song brings him over      | `src/audio/jukebox.ts`, `src/creations/santa.ts`  |
| Weather            | Falling flakes and wind                                   | `src/particles`, `src/interactions/breeze.ts`     |
| Reset              | Start again with fresh snow                               | `src/ui/controls.ts`                              |
