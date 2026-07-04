// The gameplay scene: survive the neon streets, dodge riders, grab coins.
//
// Game design:
//  - Enemies spawn from the right on a timer that tightens as the game speeds up.
//    ~25% are red-tinted "chasers" that drift toward the player's height.
//  - Score ticks up every second (scaled by speed and multiplier); coins are
//    worth 100 x multiplier. Every 5 coins raises the multiplier (max x5).
//  - A shield power-up (the 'bouns' sprite) drifts by occasionally and absorbs
//    one hit, with a second of invulnerability after it pops.
//  - Speed increases every 15 seconds, up to 3x. Background scroll, spawn rate,
//    and enemy velocity all scale with it.
class Jump extends Phaser.Scene {
    constructor() {
        super('jumpScene');
    }

    preload() {
        // set load path
        this.load.image('backgroundIMG', './assets/background.png');
        this.load.image('ground', './assets/ground.png');
        this.load.audio('bgm', './assets/bgm1.m4a');
        this.load.audio('selectsound', './assets/switchsound.wav'); // can replace with Select.wav
        this.load.audio('jumpsound', './assets/jumpsound.wav');
        this.load.audio('pickupcoin', './assets/Pickup_Coin.wav');
        this.load.audio('gameoversound', './assets/gameover.mp3');

        this.load.path = './assets/';
        this.load.atlas('platformer', 'spritesheet.png', 'spritesheet.json');
    }

    create() {
        // player tuning
        this.ACCELERATION = 1500;
        this.MAX_X_VEL = 500;   // pixels/second
        this.MAX_Y_VEL = 5000;
        this.DRAG = 1500;    // DRAG < ACCELERATION = icy slide
        this.MAX_JUMPS = 3; // change for double/triple/etc. jumps 🤾‍♀
        this.JUMP_VELOCITY = -700;
        this.Y_GRAVITY = 2600;
        this.groundY = 420;

        // run state
        this.gameOver = false;
        this.initialTime = 0;
        this.score = 0;
        this.coinCount = 0;
        this.multiplier = 1;
        this.gameSpeed = 1;       // scales spawns, enemy speed, background scroll
        this.hasShield = false;
        this.invulnUntil = this.time.now + 1500; // starting grace so the first spawn can't cheap-shot you
        this.jumps = this.MAX_JUMPS;
        this.jumping = false;
        this.jumpHoldMs = 0;

        // touch input state, driven by the on-screen buttons
        this.touchLeft = false;
        this.touchRight = false;
        this.touchJump = false;

        // scrolling world
        this.backgroundIMG = this.add.tileSprite(0, 0, 1338, 525, 'backgroundIMG').setOrigin(0, 0);
        this.groundSprite = this.add.tileSprite(0, game.config.height - tileSize, game.config.width, tileSize, 'ground').setOrigin(0);
        this.cameras.main.setBackgroundColor('#223344');

        // one-second heartbeat: clock, score trickle, difficulty ramp
        this.timedEvent = this.time.addEvent({ delay: 1000, callback: this.updateTime, callbackScope: this, loop: true });

        // set up character
        this.character = this.physics.add.sprite(game.config.width / 2, game.config.height / 2, 'platformer', 'stand01').setScale(SCALE * 2);
        this.character.dead = false;
        this.character.setCollideWorldBounds(true);
        this.character.body.setSize(20, 55, 0); // usage: setSize(width, height, center); set the size of the hitbox
        this.character.setMaxVelocity(this.MAX_X_VEL, this.MAX_Y_VEL);

        this.createAnimations();

        // enemies spawn from the right edge on a tightening timer
        this.enemies = this.physics.add.group({ allowGravity: false });
        this.physics.add.overlap(this.character, this.enemies, this.hitEnemy, null, this);
        this.spawnEnemy();          // one immediately so the street is never empty
        this.scheduleNextEnemy();

        this.spawnCoin();
        this.scheduleShield();

        // coin sparkle burst on pickup
        this.coinParticles = this.add.particles('platformer');
        this.coinEmitter = this.coinParticles.createEmitter({
            frame: 'money',
            speed: { min: 80, max: 220 },
            scale: { start: 0.5, end: 0 },
            lifespan: 450,
            gravityY: 400,
            on: false
        });

        // set up Phaser-provided cursor key input
        cursors = this.input.keyboard.createCursorKeys();
        keyM = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.M);
        keyR = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.R);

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

    createAnimations() {
        this.anims.create({
            key: 'walk',
            frames: this.anims.generateFrameNames('platformer', {
                prefix: 'walk', start: 1, end: 6, suffix: '', zeroPad: 2
            }),
            frameRate: 7,
            repeat: -1
        });
        this.anims.create({
            key: 'jump',
            defaultTextureKey: 'platformer',
            frames: [{ frame: 'jump' }],
            repeat: -1
        });
        this.anims.create({
            key: 'stand',
            defaultTextureKey: 'platformer',
            frames: this.anims.generateFrameNames('platformer', {
                prefix: 'stand', start: 1, end: 2, suffix: '', zeroPad: 2
            }),
        });
        this.anims.create({
            key: 'dead',
            defaultTextureKey: 'platformer',
            frames: this.anims.generateFrameNames('platformer', {
                prefix: 'dead', start: 1, end: 2, suffix: '', zeroPad: 2
            }),
        });
    }

    createHUD() {
        // translucent top bar so HUD text is readable over the scrolling background
        this.add.rectangle(0, 0, game.config.width, 46, 0x0a0a12, 0.6).setOrigin(0).setDepth(5);

        const hudStyle = { fontFamily: 'Courier', fontSize: '18px', color: '#ffffff' };
        this.scoreText = this.add.text(20, 23, 'Score 0', hudStyle).setOrigin(0, 0.5).setDepth(6);
        this.add.image(230, 23, 'platformer', 'money').setScale(0.7).setDepth(6);
        this.coinText = this.add.text(250, 23, 'x 0', hudStyle).setOrigin(0, 0.5).setDepth(6);
        this.multiplierText = this.add.text(330, 23, 'x1', { fontFamily: 'Courier', fontSize: '18px', color: '#ffd700' }).setOrigin(0, 0.5).setDepth(6);
        this.timeText = this.add.text(480, 23, 'Time ' + this.formatTime(this.initialTime), hudStyle).setOrigin(0.5, 0.5).setDepth(6);
        this.besttimeText = this.add.text(game.config.width - 20, 23,
            'Best ' + this.getBestScore(),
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

    // ------------------------------------------------------------ spawners

    spawnEnemy() {
        if (this.gameOver) return;
        // early spawns steer clear of the player's row so the run starts fair
        let y = this.randint(120, game.config.height - 45);
        if (this.initialTime < 5) {
            for (let i = 0; i < 5 && Math.abs(y - this.character.y) < 110; i++) {
                y = this.randint(120, game.config.height - 45);
            }
        }
        const enemy = this.enemies.create(game.config.width + 60, y, 'platformer', 'enemy');
        enemy.body.setVelocityX(-1 * this.randint(120, 260) * this.gameSpeed);
        // some enemies home in on the player's height — tinted red as a warning
        enemy.isChaser = Math.random() < 0.25;
        if (enemy.isChaser) {
            enemy.setTint(0xff6666);
        }
    }

    scheduleNextEnemy() {
        if (this.gameOver) return;
        // spawn faster as the run goes on: 1600ms at the start, floor of 500ms
        const delay = Math.max(500, (1600 - this.initialTime * 8) / this.gameSpeed);
        this.time.delayedCall(delay, () => {
            this.spawnEnemy();
            this.scheduleNextEnemy();
        });
    }

    spawnCoin() {
        if (this.gameOver) return;
        this.coin = this.physics.add.sprite(game.config.width + 40, this.randint(tileSize, this.groundY), 'platformer', 'money');
        this.coin.body.setAllowGravity(false).setVelocityX(-1 * this.randint(150, 350) * this.gameSpeed);
        this.physics.add.overlap(this.character, this.coin, (character, coin) => {
            if (this.gameOver) return;
            this.coinCount += 1;
            this.multiplier = Math.min(5, 1 + Math.floor(this.coinCount / 5));
            const points = 100 * this.multiplier;
            this.score += points;
            if (this.cache.audio.exists('pickupcoin')) this.sound.play('pickupcoin');
            this.coinEmitter.explode(8, coin.x, coin.y);
            this.addFloatingText(coin.x, coin.y - 20, '+' + points, '#ffd700');
            this.coinText.setText('x ' + this.coinCount);
            this.multiplierText.setText('x' + this.multiplier);
            this.scoreText.setText('Score ' + this.score);
            coin.destroy();
            this.coin = null;
            this.time.delayedCall(600, () => this.spawnCoin());
        });
    }

    scheduleShield() {
        if (this.gameOver) return;
        this.time.delayedCall(this.randint(12000, 20000), () => {
            if (this.gameOver) return;
            const item = this.physics.add.sprite(game.config.width + 40, this.randint(80, this.groundY), 'platformer', 'bouns');
            item.body.setAllowGravity(false).setVelocityX(-140);
            this.tweens.add({ targets: item, y: item.y + 30, duration: 700, yoyo: true, repeat: -1 });
            this.physics.add.overlap(this.character, item, (character, pickup) => {
                if (this.gameOver || this.hasShield) return;
                this.hasShield = true;
                character.setTint(0x88ffff);
                this.addFloatingText(character.x, character.y - 55, 'SHIELD!', '#00ffff');
                if (this.cache.audio.exists('selectsound')) this.sound.play('selectsound');
                pickup.destroy();
            });
            this.scheduleShield();
        });
    }

    // ------------------------------------------------------------ combat

    hitEnemy(character, enemy) {
        if (this.gameOver || this.time.now < this.invulnUntil) return;
        if (this.hasShield) {
            // the shield takes the hit: pop it, grant a second of invulnerability
            this.hasShield = false;
            character.clearTint();
            this.invulnUntil = this.time.now + 1000;
            enemy.destroy();
            this.cameras.main.flash(150, 0, 200, 255);
            this.addFloatingText(character.x, character.y - 55, 'SHIELD SAVED YOU', '#00ffff');
            this.tweens.add({ targets: character, alpha: 0.3, duration: 100, yoyo: true, repeat: 4, onComplete: () => character.setAlpha(1) });
        } else {
            character.dead = true;
            enemy.destroy();
            this.cameras.main.shake(250, 0.012);
        }
    }

    addFloatingText(x, y, str, color) {
        const t = this.add.text(x, y, str, {
            fontFamily: 'Courier', fontSize: '20px', fontStyle: 'bold', color: color
        }).setOrigin(0.5).setDepth(15);
        this.tweens.add({ targets: t, y: y - 45, alpha: 0, duration: 900, onComplete: () => t.destroy() });
    }

    // ------------------------------------------------------------ scene flow

    restartGame() {
        this.pauseBGM();
        if (this.cache.audio.exists('selectsound')) this.sound.play('selectsound');
        this.scene.restart();
    }

    goToMenu() {
        this.pauseBGM();
        if (this.cache.audio.exists('selectsound')) this.sound.play('selectsound');
        this.scene.start("menuScene");
    }

    getBestScore() {
        return parseInt(localStorage.getItem("NeonRunnerBestScore") || "0", 10);
    }

    onGameOver() {
        this.gameOver = true;
        this.jumps = 0;
        this.pauseBGM();
        if (this.cache.audio.exists('gameoversound')) this.sound.play('gameoversound', { volume: 0.8 });

        const isRecord = this.score > this.getBestScore();
        if (isRecord) {
            localStorage.setItem("NeonRunnerBestScore", this.score);
        }
        this.besttimeText.setText('Best ' + this.getBestScore());

        // dark overlay + results + restart/menu buttons
        this.add.rectangle(0, 0, game.config.width, game.config.height, 0x000000, 0.6).setOrigin(0).setDepth(20);
        this.add.text(game.config.width / 2, 150, 'GAME OVER', {
            fontFamily: 'Courier', fontSize: '52px', fontStyle: 'bold', color: '#ff5566'
        }).setOrigin(0.5).setDepth(21);
        this.add.text(game.config.width / 2, 215, `Score ${this.score}`, {
            fontFamily: 'Courier', fontSize: '34px', fontStyle: 'bold', color: '#ffd700'
        }).setOrigin(0.5).setDepth(21);
        this.add.text(game.config.width / 2, 262,
            `Time ${this.formatTime(this.initialTime)}   Coins ${this.coinCount}   Best ${this.getBestScore()}`, {
            fontFamily: 'Courier', fontSize: '20px', color: '#ffffff'
        }).setOrigin(0.5).setDepth(21);
        if (isRecord) {
            const rec = this.add.text(game.config.width / 2, 108, '★ NEW BEST! ★', {
                fontFamily: 'Courier', fontSize: '24px', fontStyle: 'bold', color: '#00ffcc'
            }).setOrigin(0.5).setDepth(21);
            this.tweens.add({ targets: rec, scale: 1.15, duration: 400, yoyo: true, repeat: -1 });
        }

        const btnStyle = {
            fontFamily: 'Courier', fontSize: '28px', fontStyle: 'bold', color: '#00ffcc',
            backgroundColor: '#101828', padding: { left: 24, right: 24, top: 10, bottom: 10 }
        };
        const restartBtn = this.add.text(game.config.width / 2 - 110, 330, 'RESTART', btnStyle)
            .setOrigin(0.5).setDepth(21).setInteractive({ useHandCursor: true });
        restartBtn.on('pointerup', () => this.restartGame());
        const menuBtn = this.add.text(game.config.width / 2 + 110, 330, 'MENU', btnStyle)
            .setOrigin(0.5).setDepth(21).setInteractive({ useHandCursor: true });
        menuBtn.on('pointerup', () => this.goToMenu());

        if (!IS_TOUCH) {
            this.add.text(game.config.width / 2, 390, '(R)estart   (M)enu', {
                fontFamily: 'Courier', fontSize: '16px', color: '#9cf'
            }).setOrigin(0.5).setDepth(21);
        }
    }

    // ------------------------------------------------------------ main loop

    update(time, delta) {
        this.physics.world.gravity.y = this.Y_GRAVITY;

        if (this.character.dead && !this.gameOver) {
            this.onGameOver();
        }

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
            this.character.anims.play(this.character.dead ? 'dead' : 'stand');
        }

        // check if character is grounded
        this.character.isGrounded = this.character.body.y >= this.groundY;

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
                if (this.jumpHoldMs === 0 && this.cache.audio.exists('jumpsound')) {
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

        // enemy housekeeping: chasers drift toward the player, off-screen enemies despawn
        this.enemies.children.each((enemy) => {
            if (!enemy.active) return;
            if (enemy.x < -80) {
                enemy.destroy();
                return;
            }
            if (enemy.isChaser && !this.gameOver) {
                enemy.body.velocity.y = Phaser.Math.Clamp(this.character.y - enemy.y, -90, 90);
            }
        });

        // coin that slips past comes back around
        if (this.coin && this.coin.body) {
            this.physics.world.wrap(this.coin, this.coin.width / 2);
        }

        // scrolling speeds up with difficulty
        this.backgroundIMG.tilePositionX += 2 * this.gameSpeed;
        this.groundSprite.tilePositionX += 3 * this.gameSpeed;
    }

    // ------------------------------------------------------------ helpers

    pauseBGM() {
        if (this.bgm && this.bgm.isPlaying) {
            this.bgm.pause();
        }
    }

    randint(min, max) {
        return Math.floor(Math.random() * (max - min + 1)) + min;
    }

    formatTime(seconds) {
        var minutes = Math.floor(seconds / 60);
        var partInSeconds = seconds % 60;
        partInSeconds = partInSeconds.toString().padStart(2, '0');
        return `${minutes}:${partInSeconds}`;
    }

    updateTime() {
        if (this.gameOver) return;
        this.initialTime += 1;
        this.timeText.setText('Time ' + this.formatTime(this.initialTime));

        // score trickles in every second, faster at higher speed and multiplier
        this.score += Math.round(10 * this.multiplier * this.gameSpeed);
        this.scoreText.setText('Score ' + this.score);

        // every 15 seconds the city gets meaner
        if (this.initialTime % 15 === 0 && this.gameSpeed < 3) {
            this.gameSpeed = Math.round((this.gameSpeed + 0.25) * 100) / 100;
            const t = this.add.text(game.config.width / 2, 140, 'SPEED UP!', {
                fontFamily: 'Courier', fontSize: '36px', fontStyle: 'bold', color: '#ff9944'
            }).setOrigin(0.5).setDepth(15);
            this.tweens.add({ targets: t, scale: 1.4, alpha: 0, duration: 1100, onComplete: () => t.destroy() });
        }
    }
}

/*Reference:
    https://ansimuz.itch.io/phaser-3-tutorial-part-9-collisions
*/
