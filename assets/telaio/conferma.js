/**
 * La finestra di conferma del telaio (lista 19, L19-1; prima lista 5, MN5, solo in Histeon). Un componente solo per
 * tutta la suite: Histeon lo carica dalle sue schermate, i moduli dalla loro copia in assets/telaio/ (si ricopia con
 * scripts/telaio-copia.mjs, non si modifica a mano).
 *
 * Uso dichiarativo: un <form data-xb-confirm="…"> chiede prima di partire. Il testo dice cosa si perde, con i numeri;
 * data-xb-confirm-title (facoltativo) è il titolo. Il bottone di conferma porta il nome dell'azione (il testo del
 * bottone che ha inviato il modulo, ED10) e diventa rosso (xb-btn--danger) quando lo è quel bottone.
 *
 * Uso da JavaScript: window.xbConferma.chiedi({ titolo, testo, azione, pericolo }) → Promise<boolean>.
 *
 * Tastiera e lettori di schermo: <dialog> modale (il fuoco resta dentro, Esc annulla), role="alertdialog" col titolo
 * e il testo collegati, il fuoco parte da «Annulla» e alla chiusura torna dove era. Testi tradotti dal plugin che lo
 * carica: window.xbConfermaTesti = { title, ok, cancel }. Solo textContent: nessun HTML dai dati.
 */
( function () {
	'use strict';
	if ( window.xbConferma ) {
		return;
	}
	var dialog = null;
	var current = null;

	function labels() {
		var own = window.xbConfermaTesti || {};
		return {
			title: own.title || 'Confermi?',
			ok: own.ok || 'Conferma',
			cancel: own.cancel || 'Annulla',
		};
	}

	function build() {
		dialog = document.createElement( 'dialog' );
		dialog.className = 'xb-confirm';
		dialog.setAttribute( 'role', 'alertdialog' );
		dialog.setAttribute( 'aria-modal', 'true' );
		dialog.setAttribute( 'aria-labelledby', 'xb-confirm-title' );
		dialog.setAttribute( 'aria-describedby', 'xb-confirm-text' );
		var form = document.createElement( 'form' );
		form.method = 'dialog';
		form.className = 'xb-confirm__body';
		var title = document.createElement( 'h2' );
		title.id = 'xb-confirm-title';
		title.className = 'xb-confirm__title';
		var text = document.createElement( 'p' );
		text.id = 'xb-confirm-text';
		text.className = 'xb-confirm__text';
		var actions = document.createElement( 'div' );
		actions.className = 'xb-confirm__actions';
		var cancel = document.createElement( 'button' );
		cancel.className = 'xb-btn xb-btn--ghost';
		cancel.value = 'cancel';
		var ok = document.createElement( 'button' );
		ok.className = 'xb-btn xb-btn--primary';
		ok.value = 'ok';
		actions.append( cancel, ok );
		form.append( title, text, actions );
		dialog.append( form );
		document.body.append( dialog );
		dialog.addEventListener( 'close', function () {
			var asked = current;
			current = null;
			if ( ! asked ) {
				return;
			}
			var yes = 'ok' === dialog.returnValue;
			if ( ! yes && asked.back && typeof asked.back.focus === 'function' ) {
				asked.back.focus();
			}
			asked.done( yes );
		} );
	}

	function clean( text ) {
		return String( text || '' ).replace( /\s+/g, ' ' ).trim();
	}

	/** Apre la finestra; done(true|false) quando si chiude. Una domanda alla volta: la seconda vale «Annulla». */
	function open( question, done ) {
		if ( current ) {
			done( false );
			return;
		}
		if ( ! dialog ) {
			build();
		}
		var words = labels();
		current = { done: done, back: question.back || document.activeElement };
		dialog.returnValue = '';
		dialog.querySelector( '.xb-confirm__title' ).textContent = clean( question.titolo ) || words.title;
		dialog.querySelector( '.xb-confirm__text' ).textContent = clean( question.testo );
		var cancel = dialog.querySelector( 'button[value="cancel"]' );
		var ok = dialog.querySelector( 'button[value="ok"]' );
		cancel.textContent = words.cancel;
		ok.textContent = clean( question.azione ) || words.ok;
		ok.className = question.pericolo ? 'xb-btn xb-btn--danger' : 'xb-btn xb-btn--primary';
		dialog.showModal();
		cancel.focus();
	}

	function chiedi( question ) {
		question = question || {};
		if ( typeof window.HTMLDialogElement !== 'function' ) {
			return Promise.resolve( window.confirm( clean( question.testo ) ) );
		}
		return new Promise( function ( resolve ) {
			open( question, resolve );
		} );
	}

	function buttonOf( form, submitter ) {
		return submitter || form.querySelector( 'button[type="submit"], button:not([type]), input[type="submit"]' );
	}

	function actionLabel( button ) {
		if ( ! button ) {
			return '';
		}
		return 'INPUT' === button.tagName ? button.value : button.textContent;
	}

	document.addEventListener( 'submit', function ( event ) {
		var form = event.target;
		if ( ! ( form instanceof window.HTMLFormElement ) || ! form.hasAttribute( 'data-xb-confirm' ) ) {
			return;
		}
		if ( '1' === form.dataset.xbConfirmed ) {
			delete form.dataset.xbConfirmed;
			return;
		}
		if ( typeof window.HTMLDialogElement !== 'function' ) {
			if ( ! window.confirm( form.getAttribute( 'data-xb-confirm' ) ) ) {
				event.preventDefault();
			}
			return;
		}
		event.preventDefault();
		var submitter = event.submitter || null;
		var button = buttonOf( form, submitter );
		open(
			{
				titolo: form.getAttribute( 'data-xb-confirm-title' ),
				testo: form.getAttribute( 'data-xb-confirm' ),
				azione: actionLabel( button ),
				pericolo: !! ( button && button.classList && button.classList.contains( 'xb-btn--danger' ) ),
				back: button,
			},
			function ( yes ) {
				if ( ! yes ) {
					return;
				}
				form.dataset.xbConfirmed = '1';
				if ( typeof form.requestSubmit === 'function' ) {
					form.requestSubmit( submitter || undefined );
				} else {
					form.submit();
				}
			}
		);
	} );

	window.xbConferma = { chiedi: chiedi };
}() );
