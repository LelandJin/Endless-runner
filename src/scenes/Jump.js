// A play scene with jump implemented
class Jump extends Phaser.Scene {
    constructor() {
        super('jumpScene');
        this.guiGenerated = false;
    }

    preload() {
        // set load path
        this.load.image('backgroundIMG', './assets/background.png');
        this.load.image('ground', './assets/ground.png');
        this.load.audio('bgm', './assets/bgm1.m4a');
        this.load.audio('selectsound', './assets/switchsound.wav'); // can replace with Select.wav
        this.load.audio('jumpsound', './assets/jumpsound.wav');
        this.load.audio('pickupcoin', './assets/Pickup_Coin.wav');

        this.load.path = './assets/';
        this.load.atlas('platformer', 'spritesheet.png', 'spritesheet.json');
    }

    create() {
        // variables and settings
        this.ACCELERATION = 1500;
        this.MAX_X_VEL = 500;   // pixels/second
        this.MAX_Y_VEL = 5000;
        this.DRAG = 1500;    // DRAG < ACCELERATION = icy slide
        this.MAX_JUMPS = 3; // change for double/triple/etc. jumps 🤾‍♀
        this.JUMP_VELOCITY = -700;
        this.Y_GRAVITY = 2600;
        this.groundY = 420;
        this.gameOver = false;
        this.WORLD_COLLIDE = true;

        this.initialTime = 0;
        this.coinCount = 0;
        this.jumps = this.MAX_JUMPS;
        this.jumping = false;
        this.jumpHoldMs = 0;

        // touch input state, driven by the on-screen buttons
        this.touchLeft = false;
        this.touchRight = false;
        this.touchJump = false;

        this.BGcolor = '#223344';

        // setup dat.gui for Game Devs
        if (this.guiGenerated == true) { // change true to false to enable gui
            this.gui = new dat.GUI();
            let playerFolder = this.gui.addFolder('Player Parameters');
            playerFolder.add(this, 'ACCELERATION', 0, 2500).step(50);
            playerFolder.add(this, 'DRAG', 0, 2000).step(50);
            playerFolder.add(this, 'JUMP_VELOCITY', -2000, 0).step(50);
            playerFolder.add(this, 'MAX_JUMPS', 1, 5).step(1);
            playerFolder.open();

            let settingsFolder = this.gui.addFolder('Settings');
            settingsFolder.add(this, 'Y_GRAVITY', 0, 5000).step(50);
            settingsFolder.addColor(this, 'BGcolor');
            settingsFolder.add(this, 'WORLD_COLLIDE');
            this.guiGenerated = true; // prevent multiple gui on screen
        }

        // place tile sprite
        this.backgroundIMG = this.add.tileSprite(0, 0, 1338, 525, 'backgroundIMG').setOrigin(0, 0);

        // For each 1000 ms or 1 second, call updateTime
        this.timedEvent = this.time.addEvent({ delay: 1000, callback: this.updateTime, callbackScope: this, loop: true });

        // add 3 initial drivers
        this.driver01 = this.physics.add.sprite(this.randint(700, game.config.width - tileSize), this.randint(200, 300), 'platformer', 'enemy');
        this.driver01.body.setAllowGravity(false).setVelocityX(-1 * this.randint(100, 200));
        this.driver02 = this.physics.add.sprite(this.randint(700, game.config.width - tileSize), this.randint(300, 400), 'platformer', 'enemy');
        this.driver02.body.setAllowGravity(false).setVelocityX(-1 * this.randint(200, 300));
        this.driver03 = this.physics.add.sprite(this.randint(720, game.config.width - tileSize), this.randint(400, 500), 'platformer', 'enemy');
        this.driver03.body.setAllowGravity(false).setVelocityX(-1 * this.randint(250, 320));

        // set up character
        this.character = this.physics.add.sprite(game.config.width / 2, game.config.height / 2, 'platformer', 'stand01').setScale(SCALE * 2);
        this.character.dead = false;
        this.character.setCollideWorldBounds(this.WORLD_COLLIDE);
        this.character.body.setSize(20, 55, 0); // usage: setSize(width, height, center); set the size of the hitbox
        this.character.setMaxVelocity(this.MAX_X_VEL, this.MAX_Y_VEL);

        // create animations
        this.anims.create({
            key: 'walk',
            frames: this.anims.generateFrameNames('platformer', {
                prefix: 'walk',
                start: 1,
                end: 6,
                suffix: '',
                zeroPad: 2
            }),
            frameRate: 7,
            repeat: -1
        });
        this.anims.create({
            key: 'jump',
            defaultTextureKey: 'platformer',
            frames: [
                { frame: 'jump' }
            ],
            repeat: -1
        });
        this.anims.create({
            key: 'stand',
            defaultTextureKey: 'platformer',
            frames: this.anims.generateFrameNames('platformer', {
                prefix: 'stand',
                start: 1,
                end: 2,
                suffix: '',
                zeroPad: 2
            }),
        });
        this.anims.create({
            key: 'dead',
            defaultTextureKey: 'platformer',
            frames: this.anims.generateFrameNames('platformer', {
                prefix: 'dead',
                start: 1,
                end: 2,
                suffix: '',
                zeroPad: 2
            }),
        });

        // set up Phaser-provided cursor key input
        cursors = this.input.keyboard.createCursorKeys();

        // crashing into any driver kills the character
        const crashDriver = (character, driver) => {
            if (!this.gameOver) {
                character.dead = true;
                driver.destroy();
            }
        };
        this.physics.add.collider(this.character, this.driver01, crashDriver);
        this.physics.add.collider(this.character, this.driver02, crashDriver);
        this.physics.add.collider(this.character, this.driver03, crashDriver);

        // coins respawn after pickup so collecting stays part of the game loop
        this.spawnCoin();

        // Define keys
        keyP = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.P);
        keyM = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.M);
        keyR = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.R);
        keyQ = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.Q);

        this.createHUD();
        if (IS_TOUCH) {
            this.createTouchControls();
        }

        // play background music (reuse across restarts so we don't stack sounds).
        // guard the cache: if the browser can't decode the m4a, play without music
        this.bgm = this.sound.get('bgm');
        if (!this.bgm && this.cache.audio.exists('bgm')) {
            this.bgm = this.sound.add('bgm', {
                mute: false,
                volume: 0.7,
                rate: 1,
                loop: true,
                delay: 0
            });
        }
        if (this.bgm && !this.bgm.isPlaying) {
            this.bgm.play();
        }
    }

    createHUD() {
        // translucent top bar so HUD text is readable over the scrolling background
        this.add.rectangle(0, 0, game.config.width, 46, 0x0a0a12, 0.6).setOrigin(0).setDepth(5);

        const hudStyle = { fontFamily: 'Courier', fontSize: '18px', color: '#ffffff' };
        this.add.image(28, 23, 'platformer', 'money').setScale(0.7).setDepth(6);
        this.coinText = this.add.text(48, 23, 'x ' + this.coinCount, hudStyle).setOrigin(0, 0.5).setDepth(6);
        this.timeText = this.add.text(game.config.width / 2, 23, 'Time ' + this.formatTime(this.initialTime), hudStyle).setOrigin(0.5).setDepth(6);
        this.besttimeText = this.add.text(game.config.width - 20, 23,
            'Best ' + this.formatTime(localStorage.getItem("NeonRunnerBestTime")),
            { fontFamily: 'Courier', fontSize: '18px', color: '#00ffcc' }).setOrigin(1, 0.5).setDepth(6);

        if (!IS_TOUCH) {
            this.add.text(game.config.width / 2, 60, '←↑→ move/jump   (M)enu   (R)estart',
                { fontFamily: 'Courier', fontSize: '14px', color: '#9cf' }).setOrigin(0.5).setDepth(6);
        }
    }

    // on-screen controls for phones: ◀ ▶ on the left, JUMP on the right, ≡ menu top-right
    createTouchControls() {
        const held = (btn, prop) => {
            btn.on('pointerdown', () => { this[prop] = true; btn.setAlpha(0.9); });
            btn.on('pointerup', () => { this[prop] = false; btn.setAlpha(0.5); });
            btn.on('pointerout', () => { this[prop] = false; btn.setAlpha(0.5); });
        };

        const btnStyle = {
            fontFamily: 'Courier',
            fontSize: '42px',
            color: '#ffffff',
            backgroundColor: '#101828',
            padding: { left: 24, right: 24, top: 12, bottom: 12 }
        };

        const leftBtn = this.add.text(30, game.config.height - 30, '◀', btnStyle)
            .setOrigin(0, 1).setDepth(10).setAlpha(0.5).setInteractive();
        const rightBtn = this.add.text(150, game.config.height - 30, '▶', btnStyle)
            .setOrigin(0, 1).setDepth(10).setAlpha(0.5).setInteractive();
        const jumpBtn = this.add.text(game.config.width - 30, game.config.height - 30, '⭡ JUMP', {
            fontFamily: 'Courier',
            fontSize: '32px',
            color: '#ffffff',
            backgroundColor: '#104028',
            padding: { left: 28, right: 28, top: 18, bottom: 18 }
        }).setOrigin(1, 1).setDepth(10).setAlpha(0.5).setInteractive();

        held(leftBtn, 'touchLeft');
        held(rightBtn, 'touchRight');
        held(jumpBtn, 'touchJump');

        const menuBtn = this.add.text(game.config.width - 12, 56, '≡ menu', {
            fontFamily: 'Courier',
            fontSize: '18px',
            color: '#9cf',
            backgroundColor: '#101828',
            padding: { left: 10, right: 10, top: 4, bottom: 4 }
        }).setOrigin(1, 0).setDepth(10).setAlpha(0.7).setInteractive();
        menuBtn.on('pointerup', () => this.goToMenu());
    }

    spawnCoin() {
        this.coin = this.physics.add.sprite(this.randint(tileSize, 400), this.randint(tileSize, 400), 'platformer', 'money');
        this.coin.body.setAllowGravity(false).setVelocityX(-1 * this.randint(150, 600));
        this.physics.add.overlap(this.character, this.coin, (character, coin) => {
            if (!this.gameOver) {
                this.coinCount += 1;
                this.sound.play('pickupcoin');
                this.coinText.setText('x ' + this.coinCount);
                coin.destroy();
                this.coin = null;
                // respawn a fresh coin shortly after pickup
                this.time.delayedCall(800, () => {
                    if (!this.gameOver) this.spawnCoin();
                });
            }
        });
    }

    restartGame() {
        this.pauseBGM();
        this.sound.play('selectsound');
        this.scene.restart();
    }

    goToMenu() {
        this.pauseBGM();
        this.sound.play('selectsound');
        this.scene.start("menuScene");
    }

    onGameOver() {
        this.gameOver = true;
        this.MAX_JUMPS = 0; // dead man no jumps
        this.jumps = 0;

        // persist best time
        if (this.initialTime > localStorage.getItem("NeonRunnerBestTime")) {
            localStorage.setItem("NeonRunnerBestTime", this.initialTime);
        }
        const best = localStorage.getItem("NeonRunnerBestTime");
        this.besttimeText.setText('Best ' + this.formatTime(best));

        // dark overlay + results + restart/menu buttons
        this.add.rectangle(0, 0, game.config.width, game.config.height, 0x000000, 0.6).setOrigin(0).setDepth(20);
        this.add.text(game.config.width / 2, 170, 'GAME OVER', {
            fontFamily: 'Courier', fontSize: '52px', fontStyle: 'bold', color: '#ff5566'
        }).setOrigin(0.5).setDepth(21);
        this.add.text(game.config.width / 2, 235,
            `Time ${this.formatTime(this.initialTime)}   Coins ${this.coinCount}   Best ${this.formatTime(best)}`, {
            fontFamily: 'Courier', fontSize: '22px', color: '#ffffff'
        }).setOrigin(0.5).setDepth(21);

        const btnStyle = {
            fontFamily: 'Courier', fontSize: '28px', fontStyle: 'bold', color: '#00ffcc',
            backgroundColor: '#101828', padding: { left: 24, right: 24, top: 10, bottom: 10 }
        };
        const restartBtn = this.add.text(game.config.width / 2 - 110, 320, 'RESTART', btnStyle)
            .setOrigin(0.5).setDepth(21).setInteractive({ useHandCursor: true });
        restartBtn.on('pointerup', () => this.restartGame());
        const menuBtn = this.add.text(game.config.width / 2 + 110, 320, 'MENU', btnStyle)
            .setOrigin(0.5).setDepth(21).setInteractive({ useHandCursor: true });
        menuBtn.on('pointerup', () => this.goToMenu());

        if (!IS_TOUCH) {
            this.add.text(game.config.width / 2, 380, '(R)estart   (M)enu', {
                fontFamily: 'Courier', fontSize: '16px', color: '#9cf'
            }).setOrigin(0.5).setDepth(21);
        }
    }

    update(time, delta) {
        // allow dat.gui updates on some parameters
        this.physics.world.gravity.y = this.Y_GRAVITY;
        this.cameras.main.setBackgroundColor(this.BGcolor);

        if (this.character.dead && !this.gameOver) {
            this.onGameOver();
        }

        // check keyboard input ...
        // press R to restart the game
        if (Phaser.Input.Keyboard.JustDown(keyR)) {
            this.restartGame();
            return;
        }
        if (Phaser.Input.Keyboard.JustDown(keyM)) {
            this.goToMenu();
            return;
        }

        const moveLeft = !this.character.dead && (cursors.left.isDown || this.touchLeft);
        const moveRight = !this.character.dead && (cursors.right.isDown || this.touchRight);

        if (moveLeft) {
            this.character.body.setAccelerationX(-this.ACCELERATION);
            this.character.setFlip(true, false);
            this.character.anims.play('walk', true);
        } else if (moveRight) {
            this.character.body.setAccelerationX(this.ACCELERATION);
            this.character.resetFlip();
            this.character.anims.play('walk', true);
        } else {
            // set acceleration to 0 so DRAG will take over
            this.character.body.setAccelerationX(0);
            this.character.body.setDragX(this.DRAG);
            if (this.character.dead) {
                this.character.anims.play('dead');
            } else {
                this.character.anims.play('stand');
            }
        }

        // check if character is grounded
        this.character.isGrounded = this.character.body.y >= this.groundY;

        // if so, we have jumps to spare
        if (this.character.isGrounded && !this.character.dead) {
            this.jumps = this.MAX_JUMPS; // refresh jumps
            this.jumping = false;
        } else if (this.character.dead) {
            this.jumps = 0;
            this.character.anims.play('dead');
        } else {
            this.character.anims.play('jump');
        }

        // unified jump input: keyboard UP or the on-screen JUMP button.
        // allow steady velocity change up to a certain hold duration (150ms)
        const jumpHeld = !this.character.dead && (cursors.up.isDown || this.touchJump);
        if (jumpHeld) {
            if (this.jumps > 0 && this.jumpHoldMs < 150) {
                if (this.jumpHoldMs === 0) {
                    this.sound.play('jumpsound');
                }
                this.character.body.velocity.y = this.JUMP_VELOCITY;
                this.jumping = true;
            }
            this.jumpHoldMs += delta;
        } else {
            // letting go of jump subtracts a jump
            if (this.jumping) {
                this.jumps--;
                this.jumping = false;
            }
            this.jumpHoldMs = 0;
        }

        // wrap physics object(s) .wrap(gameObject, padding) — skip destroyed ones
        for (const driver of [this.driver01, this.driver02, this.driver03]) {
            if (driver.active && driver.body) {
                this.physics.world.wrap(driver, driver.width / 2);
            }
        }
        if (this.coin && this.coin.body) {
            this.physics.world.wrap(this.coin, this.coin.width / 2);
        }
        this.backgroundIMG.tilePositionX += 3;  // update tile sprite
    }

    pauseBGM() {
        if (this.bgm && this.bgm.isPlaying) {
            this.bgm.pause();
        }
    }

    randint(min, max) {
        return Math.floor(Math.random() * (max - min + 1)) + min;
    }

    formatTime(seconds) {
        // Minutes
        var minutes = Math.floor(seconds / 60);
        // Seconds
        var partInSeconds = seconds % 60;
        // Adds left zeros to seconds
        partInSeconds = partInSeconds.toString().padStart(2, '0');
        // Returns formated time
        return `${minutes}:${partInSeconds}`;
    }

    updateTime() {
        if (!this.gameOver) {
            this.initialTime += 1;
            this.timeText.setText('Time ' + this.formatTime(this.initialTime));
        }
    }
}

/*Reference:
    https://ansimuz.itch.io/phaser-3-tutorial-part-9-collisions
*/
