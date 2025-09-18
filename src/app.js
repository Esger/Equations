import { inject } from 'aurelia-framework';
import { EventAggregator } from 'aurelia-event-aggregator';
import { MySettingsService } from 'services/my-settings-service';
import $ from 'jquery';

@inject(Element, EventAggregator, MySettingsService)
export class App {
	size = 5;
	count = 0;
	total = 0;
	languages = [
		{ code: 'en-UK', name: 'English' },
		{ code: 'nl-NL', name: 'Nederlands' }
	]
	translations = {
		'en-UK': {
			'title': 'Equations',
			'helpTitle': 'How to play',
			'helpTextMouse': 'Click on a letter to start a word. Move around and click to finish and submit the word.',
			'helpTextTouch': 'Touch a letter to start your word. Move your finger to form the word. Lift to submit the word.'
		},
		'nl-NL': {
			'title': 'Vergelijkingen',
			'helpTitle': 'Hoe werkt het',
			'helpTextMouse': 'Klik op een letter om een woord te beginnen. Muis over andere letters en klik om het woord te maken.',
			'helpTextTouch': 'Raak de beginletter van je woord aan, ga rond met je vinger om het woord te vormen en laat los om het woord te voltooien.'
		}
	}

	constructor(element, eventAggregator, settingsService) {
		this._element = element;
		this._eventAggregator = eventAggregator;
		this._settingsService = settingsService;
		const lang = navigator.language || navigator.userLanguage;
		this.selectedLanguage = this.languages.find(l => l.code === lang) || this.languages[0];
		this.selectedLanguageCode = this.selectedLanguage.code;
		$('html').attr('lang', this.selectedLanguageCode);
		this._determineTouchDevice();
	}

	attached() {
		this.highScore = this._settingsService.getSettings('high-score') || 0;
		this._wordSubscription = this._eventAggregator.subscribe('current-word', word => {
			this.equation = word.map(symbol => symbol.letter).join('');
			this.score = 0;
		});
		this._wordSubmittedSubscription = this._eventAggregator.subscribe('word-submitted', data => {
			if (!data.success) {
				this.score = 0;
			} else {
				this.equation = data.equation.map(symbol => symbol.letter).join('');
				const parts = this.equation.split('=');
				console.log(this.equation, eval(parts[0]), parts.length);
				this.score = this.equation.length + eval(parts[0]) * parts.length;
				this.count += data.success;
				this.total += this.score;
			}
			if (this.total > this.highScore) {
				this.highScore = this.total;
				this._settingsService.saveSettings('high-score', this.highScore);
			}
		});
	}

	detached() {
		this._wordSubscription.dispose();
		this._wordSubmittedSubscription
		clearInterval(this._scoreTransferTimer);
	}
	changeLanguage(language) {
		this.selectedLanguage = language;
		this.selectedLanguageCode = language.code;
		this._wordlistService.setLanguage(language);
		$('[popover]')[0].hidePopover();
	}
	_determineTouchDevice() {
		this._setIsTouchDevice('ontouchstart' in document.documentElement || navigator.maxTouchPoints > 0);
		$('body').one('touchstart', _ => this._setIsTouchDevice(true))
	}

	_setIsTouchDevice(isTouch) {
		this.isTouchDevice = isTouch;
		$('html').toggleClass('touch-device', isTouch);
		sessionStorage.setItem('touch-device', isTouch);
	}

}
