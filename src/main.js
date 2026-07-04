/*******************************************************************************************************************************
* main.js Header
*   collaborator names: Leland Jin(Programmer), Qingzhao Cao(Lakery-Character Artist), Qijun Lin (Jerry - Artist/programmer)
*   game title: Neon Runner
*   date completed: May 5, 2021
*   creative tilt justification:

      programming:
        1. We used localStorage to track longest time lasted across restarts.
        2. The logic to pause existing background music and restart the game.
        3. Jump mechanics is a lot of learning.
        4. Coin collection.
        5. Use of phaser.physics.collider!
        6. formatTime() and updateTime().
        7. Issue page on github.

      Art:
        1. We are proud of our own music and artwork by our artists.

********************************************************************************************************************************
*/
"use strict"; // use no undeclared varibles

// Global Bariables
let cursors;
const SCALE = 0.8;
const tileSize = 35;

// reserve keyboard variables
let keyC, keyF, keyR, keyLEFT, keyRIGHT, keyUP, keyDOWN, keyW, keyS, keyA, keyD, keyQ, keyP, keyM, keyV;

// true on iPhone/iPad/Android — used to show touch controls instead of keyboard hints
const IS_TOUCH = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;

// only initialize best score once, so it survives page reloads and app relaunches
if (localStorage.getItem("NeonRunnerBestScore") === null) {
  localStorage.setItem("NeonRunnerBestScore", 0);
}

// main game object
let config = {
  type: Phaser.WEBGL,
  width: 840,
  height: 525,
  scale: {
    // scale the fixed-size game world to fill any phone/desktop screen
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH
  },
  physics: {
    default: 'arcade',
    arcade: {
      debug: false, // set to true to see velocity vectors and hitboxes
      gravity: {
        x: 0,
        y: 0
      }
    }
  },
  scene: [Menu, Credit, Jump]
};

var game = new Phaser.Game(config);

// set UI sizes
let borderUISize = game.config.height / 15;
let borderPadding = borderUISize / 3;


/*******************************************************************************************************************************
* Credit:
*   See README.md
********************************************************************************************************************************
*/
