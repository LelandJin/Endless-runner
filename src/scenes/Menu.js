class Menu extends Phaser.Scene {
  constructor() {
    super("menuScene");
  }

  preload() {
    // load audio
    this.load.audio('switchsound', './assets/Select.wav');

    // load image
    this.load.image('menu_background', './assets/MENU.png');
  }

  create() {
    // Create background img
    this.add.image(410, 250, 'menu_background');

    // panel that covers the legacy "[P]LAY / [C]REDIT" text baked into MENU.png
    this.add.rectangle(420, 392, 340, 215, 0x0a0a12, 1)
      .setStrokeStyle(2, 0x00ffcc, 0.6);

    this.add.text(game.config.width / 2, 312, 'Dodge riders · Grab coins · Survive', {
      fontFamily: 'Courier',
      fontSize: '16px',
      color: '#ffd700'
    }).setOrigin(0.5);

    // tappable buttons (work with mouse too); keyboard P/C still supported below
    this.makeButton(game.config.width / 2, 358, '▶  PLAY', () => this.startGame());
    this.makeButton(game.config.width / 2, 432, 'CREDITS', () => this.showCredits());

    const hint = IS_TOUCH ? 'Tap a button to start' : '(P)lay   (C)redits';
    this.add.text(game.config.width / 2, 480, hint, {
      fontFamily: 'Courier',
      fontSize: '16px',
      color: '#9cf'
    }).setOrigin(0.5);

    // define keys
    keyC = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.C);
    keyP = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.P);
  }

  makeButton(x, y, label, onClick) {
    const btn = this.add.text(x, y, label, {
      fontFamily: 'Courier',
      fontSize: '30px',
      fontStyle: 'bold',
      color: '#00ffcc',
      backgroundColor: '#101828',
      padding: { left: 26, right: 26, top: 10, bottom: 10 }
    }).setOrigin(0.5);

    btn.setInteractive({ useHandCursor: true })
      .on('pointerover', () => btn.setStyle({ color: '#ffffff', backgroundColor: '#1b2a44' }))
      .on('pointerout', () => btn.setStyle({ color: '#00ffcc', backgroundColor: '#101828' }))
      .on('pointerdown', () => btn.setScale(0.95))
      .on('pointerup', () => {
        btn.setScale(1);
        onClick();
      });
    return btn;
  }

  startGame() {
    this.sound.play('switchsound');
    this.scene.start("jumpScene");
  }

  showCredits() {
    this.sound.play('switchsound');
    this.scene.start("creditScene");
  }

  update() {
    if (Phaser.Input.Keyboard.JustDown(keyP)) {
      this.startGame();
    }

    if (Phaser.Input.Keyboard.JustDown(keyC)) {
      this.showCredits();
    }
  }
}
