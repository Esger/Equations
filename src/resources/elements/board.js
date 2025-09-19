import { inject, bindable } from 'aurelia-framework';
import { EventAggregator } from 'aurelia-event-aggregator';
@inject(Element, EventAggregator)
export class Board {
	@bindable wordCount = 0;
	@bindable size;
	@bindable language;
	@bindable score;
	isCorrect = false;
	_maxSize = 11;
	letters = [];
	_charPool = [];
	word = [];

	numberChars = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];
	level1Chars = ['+', '+', '+', '+', '=', '='];
	level2Chars = ['-', '-', '-', '=', '='];
	level3Chars = ['*', '*'];
	level4Chars = ['/', '/', '='];
	allCharsSet = ['+', '-', '*', '/', '=', '1', '2', '3', '4', '5', '6', '7', '8', '9'];

	constructor(element, eventAggregator) {
		this._element = element;
		this._eventAggregator = eventAggregator;
		this._addLetterClickedSubscription();
		this.level = 1;
	}

	bind() {
		this._minSize = this.size;
		this._fillPool();
		this._fillLetters();
	}

	detached() {
		this._letterClickedSubscription?.dispose();
		this._hoverSubscription.dispose();
	}

	wordCountChanged() {
		const oldSize = this.size;
		const wordsToNextLevel = 10;
		const minLetterSize = 50;
		const maxSize = Math.min(this._element.clientWidth / minLetterSize, this._maxSize);
		this.size = Math.floor(Math.min((this.wordCount / wordsToNextLevel) + this._minSize, maxSize));
		(oldSize !== this.size) && this._fillLetters();
	}

	onTouchMove(event) {
		const x = event.touches[0].clientX;
		const y = event.touches[0].clientY;
		const target = document.elementFromPoint(x, y);
		const targetId = target.parentElement.id.split('-')[1];
		const letter = this.letters.find(letter => letter.id == targetId);
		if (typeof letter === 'object' && letter.id !== this._previousId) {
			this._eventAggregator.publish('letter-hovered', letter);
			this._previousId = letter.id
		}
	}

	_addLetter(letter) {
		if (this.word.includes(letter)) {
			this._setAnimation('down');
			const removeFromWord = this.word.splice(this.word.indexOf(letter) + 1);
			removeFromWord.forEach(l => l.inWord = false);
		} else {
			this.word.push(letter);
			letter.inWord = true;
		}
	}

	_resetStates() {
		this.letters.forEach(letter => {
			letter.adjacent = false;
			letter.inWord = false;
			letter.wordStart = null;
			letter.selected = false;
		});
	}

	_addHoverSubscription() {
		this._hoverSubscription = this._eventAggregator.subscribe('letter-hovered', letter => {
			if (!this._firstLetter) return;
			if (typeof letter !== 'object') return;
			if (letter.adjacent || letter.inWord) {
				this._addLetter(letter);
				this._surroundingLetters(letter);
				this._eventAggregator.publish('current-word', this.word);
			}
		});
	}

	_addLetterClickedSubscription() {
		this._letterClickedSubscription = this._eventAggregator.subscribeOnce('letter-clicked', letter => {

			if (!this._firstLetter) {
				this._addHoverSubscription();
				this._firstLetter = letter;
				letter.wordStart = true;
				this.word = [];
				this._addLetter(letter);
				this._surroundingLetters(letter);
				this._addLetterClickedSubscription();
				this._eventAggregator.publish('current-word', this.word);
			} else {
				const correctEquation = this._checkEquation();
				this._hoverSubscription?.dispose();
				this._resetStates();
				this._firstLetter = null;
				this._eventAggregator.publish('word-submitted', { success: correctEquation, score: this.score, equation: structuredClone(this.word) });
				if (correctEquation) {
					this._win();
				} else {
					this._wrong();
					this._eventAggregator.publish('current-word', []);
					this.word = [];
					setTimeout(_ => {
						this.waitForAnimations = false;
					}, 500);
				}
				this._addLetterClickedSubscription();
			}
		});
	}

	_stripLeft(string) {
		return eval(string.replace(/^0+/, '')) || 0;
	}

	_checkEquation() {
		const equation = this.word.map(l => l.letter).join('');
		if (!equation || typeof equation !== 'string' || !equation.includes('=')) return false;

		const sides = equation.split('=').map(side => this._stripLeft(side));
		const first = sides[0];
		this.isCorrect = sides.every(side => side == first);
		this.score = this.isCorrect * (first * sides.length + equation.length);

		return this.isCorrect;
	}

	_removeWordFromBoard() {
		this.word.forEach((letter, index, word) => {
			const $letter = $('#letter-' + letter.id);
			$letter.one('transitionend', _ => {
				letter.entering = true;
				letter.y = -1;
				do {
					letter.letter = this._getRandomLetter();
				} while (!this._hasMinimalOperators());
				setTimeout(_ => {
					// top of column
					letter.y = this.size - 1 - this.letters.filter(l => !l.removed && l.x === letter.x).length;
					letter.removed = false;
					letter.entering = false;
				});
			});
			letter.removed = true;
			letter.inWord = false;
			letter.oldLetter = letter.letter;
			letter.letter = undefined;
			const lettersAbove = this.letters.filter(l => l.y < letter.y && l.x === letter.x);
			lettersAbove.forEach(l => l.y++);
			if (word.indexOf(letter) === word.length - 1) {
				this.word = [];
			}
		});
	}

	_win() {
		this._setAnimation('right');
		this._removeWordFromBoard();
	}

	_wrong() {
		this._setAnimation('down');
	}

	_setAnimation(direction = 'right') {
		if (direction === 'right')
			document.getElementById('feedback').style.setProperty('--translate', '25vw 0');
		if (direction === 'down')
			document.getElementById('feedback').style.setProperty('--translate', '0 30vw');
	}

	_surroundingLetters(centerLetter) {
		this.letters.forEach(letter => letter.adjacent = false);
		const surroundingLetters = this.letters.filter(letter => {
			const isSelf = letter.id === centerLetter.id;
			return !letter.inWord && !isSelf && Math.abs(centerLetter.x - letter.x) <= 1 && Math.abs(centerLetter.y - letter.y) <= 1;
		});
		surroundingLetters.forEach(letter => letter.adjacent = true);
	}

	_fillPool() {
		this._charPool = this.numberChars;
		switch (this.level) {
			case 1:
				this._charPool = this._charPool.concat(this.level1Chars);
				break;
			case 2:
				this._charPool = this._charPool.concat(this.level1Chars, this.level2Chars);
				break;
			case 3:
				this._charPool = this._charPool.concat(this.level1Chars, this.level2Chars, this.level3Chars);
				break;
			case 4:
				this._charPool = this._charPool.concat(this.level1Chars, this.level2Chars, this.level3Chars, this.level4Chars);
				break;
			default:
				this._charPool = this._charPool.concat(this.level1Chars, this.level2Chars, this.level3Chars, this.level4Chars);
		}
	}

	_hasMinimalOperators() {
		const equals = '=';
		const operators = ['+', '-', '*', '/'];
		const hasAllNeededChars = this.letters.some(letter => letter.letter == equals) &&
			this.letters.some(letter => operators.includes(letter.letter));
		return hasAllNeededChars;
	}

	_getRandomLetter() {
		return this._charPool[Math.floor(Math.random() * this._charPool.length)];
	}

	_fillLetters() {
		while (!this._hasMinimalOperators()) {
			let idCounter = 0;
			this.letters = [];
			for (let y = 0; y < this.size; y++) {
				for (let x = 0; x < this.size; x++) {
					const letter = {
						letter: this._getRandomLetter(),
						x: x,
						y: y,
						id: ++idCounter + ''
					};
					this.letters.push(letter);
				}
			}
		}
	}
}
