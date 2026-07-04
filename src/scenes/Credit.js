class Credit extends Phaser.Scene {
  constructor() {
    super("creditScene");
  }

  preload() {
    // load image
    this.load.image('creditPage', './assets/Credit.png');

    // load audio
    this.load.audio('switchsound', './assets/switchsound.wav');
  }

  create() {
    // Define keys
    keyM = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.M);
    this.add.image(410, 310, 'creditPage');

    const hint = IS_TOUCH ? 'Tap anywhere to return' : 'Press (M) for Menu';
    this.add.text(game.config.width / 2, game.config.height - 25, hint, {
      fontFamily: 'Courier',
      fontSize: '18px',
      color: '#00ffcc',
      backgroundColor: '#101828',
      padding: { left: 12, right: 12, top: 4, bottom: 4 }
    }).setOrigin(0.5);

    // tap/click anywhere returns to menu
    this.input.once('pointerup', () => this.backToMenu());
  }

  backToMenu() {
    this.sound.play('switchsound');
    this.scene.start("menuScene");
  }

  update() {
    if (Phaser.Input.Keyboard.JustDown(keyM)) {
      this.backToMenu();
    }
  }
}
