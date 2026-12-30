/* Ricerca locale dei campi e avviso di uscita. Solo nei moduli che lo chiedono. */
( function () {
	'use strict';
	const testi = window.xbImpostazioniTesti;
	if ( ! testi ) {
		return;
	}

	function crea( tag, classe, testo ) {
		const el = document.createElement( tag );
		el.className = classe;
		if ( testo ) {
			el.textContent = testo;
		}
		return el;
	}

	function pulsante( titolo, azione ) {
		const el = crea( 'button', 'xb-btn xb-btn--small', titolo );
		el.type = 'button';
		el.addEventListener( 'click', azione );
		return el;
	}

	function controlli( modulo, ancheBloccati = false ) {
		// elements rispetta anche form="…" sui controlli esterni e quelli affidati a un altro modulo.
		return Array.from( modulo.elements ).filter( el => el.name &&
			el.matches( 'input, select, textarea' ) && ( ancheBloccati || ! el.matches( ':disabled, [readonly]' ) ) &&
			! [ 'hidden', 'button', 'submit', 'reset', 'image', 'search' ].includes( el.type ) );
	}

	function normale( testo ) {
		return testo.toLowerCase().normalize( 'NFD' ).replace( /[\u0300-\u036f]/g, '' );
	}

	function dicitura( nodo, breve = false ) {
		if ( ! nodo ) {
			return '';
		}
		// Le etichette possono contenere il campo stesso. Non indicizzare dati, scelte o anteprime.
		const copia = nodo.cloneNode( true );
		copia.querySelectorAll( 'input, textarea, select, button, output, script, style, [hidden], [aria-hidden=true], .description, .xb-campi__torna' ).forEach( el => el.remove() );
		if ( breve ) {
			copia.querySelectorAll( 'strong + small' ).forEach( el => el.remove() );
		} else {
			copia.querySelectorAll( 'strong + small' ).forEach( el => el.before( ' ' ) );
		}
		return copia.textContent.replace( /\s+/g, ' ' ).trim();
	}

	function etichetta( el, breve = false ) {
		const riga = dicitura( el.closest( 'tr' )?.querySelector( 'th' ) );
		const parole = Array.from( el.labels || [], nodo => dicitura( nodo, breve ) ).filter( parola => parola && parola !== riga );
		const label = Array.from( new Set( parole ) ).join( ' · ' ) || el.getAttribute( 'aria-label' ) || '';
		const nome = riga && label && ! label.includes( riga ) ? riga + ' · ' + label : label || riga;
		if ( ! nome ) {
			return '';
		}
		const gruppo = el.closest( 'fieldset, details, section' );
		const titolo = dicitura( gruppo?.querySelector( 'legend, summary, h2, h3, h4' ) );
		return titolo && ! nome.startsWith( titolo ) ? titolo + ' · ' + nome : nome;
	}

	function apriGruppi( el ) {
		for ( let p = el.parentElement; p; p = p.parentElement ) {
			if ( p.classList.contains( 'postbox' ) && p.classList.contains( 'closed' ) ) {
				p.classList.remove( 'closed' );
				p.querySelector( '.postbox-header .handlediv' )?.setAttribute( 'aria-expanded', 'true' );
			}
			if ( p.tagName === 'DETAILS' ) {
				p.open = true;
			}
		}
	}

	// Il frammento contiene un nome, mai un selettore o un valore. Cerca nel solo modulo abilitato.
	function destinazione() {
		if ( ! location.hash.startsWith( '#xb-campo=' ) ) {
			return;
		}
		const nome = new URLSearchParams( location.hash.slice( 1 ) ).get( 'xb-campo' ) || '';
		if ( ! /^[A-Za-z0-9_][A-Za-z0-9_\[\]-]{0,110}$/.test( nome ) ) {
			return;
		}
		for ( const modulo of document.querySelectorAll( 'form[data-xb-campi-pronti]' ) ) {
			const possibili = controlli( modulo ).filter( el => el.name === nome &&
				! [ 'file', 'password' ].includes( el.type ) && ! el.closest( '[hidden], [inert], [aria-hidden=true]' ) );
			const scelto = possibili.find( el => el.checked ) || possibili[ 0 ];
			if ( ! scelto ) {
				continue;
			}
			apriGruppi( scelto );
			if ( scelto.getClientRects().length ) {
				scelto.focus( { preventScroll: true } );
				scelto.scrollIntoView( { block: 'center', inline: 'nearest' } );
				return;
			}
		}
	}

	function cerca( modulo ) {
		const esistente = modulo.querySelector( '[data-xb-cerca-campi]' );
		const barra = crea( 'div', 'xb-campi' );
		const campo = esistente || crea( 'input', 'xb-campi__cerca' );
		if ( esistente ) {
			esistente.parentElement.after( barra );
		} else {
			const label = crea( 'label', 'xb-campi__label', testi.cerca );
			campo.type = 'search';
			campo.autocomplete = 'off';
			campo.spellcheck = false;
			label.append( campo );
			barra.append( label );
			modulo.before( barra );
		}
		const stato = crea( 'span', 'xb-campi__stato' );
		stato.setAttribute( 'role', 'status' );
		stato.setAttribute( 'aria-atomic', 'true' );
		const comandi = crea( 'div', 'xb-campi__comandi' );
		const menu = crea( 'div', 'xb-campi__azioni' );
		const torna = pulsante( testi.torna, indietro );
		torna.classList.add( 'xb-campi__torna' );
		let risultati = [];
		let indice = 0;
		let scelto;
		const prima = pulsante( testi.prima, () => mostra( indice - 1 ) );
		const dopo = pulsante( testi.dopo, () => mostra( indice + 1 ) );
		const apri = pulsante( testi.vai, vai );
		apri.classList.add( 'xb-btn--primary' );
		menu.append( prima, dopo, apri, pulsante( testi.esci, azzera ) );
		comandi.append( stato, menu );
		barra.append( comandi );

		function mostra( posizione ) {
			const n = risultati.length;
			indice = n ? ( posizione + n ) % n : 0;
			const conta = testi.risultato.replace( '%1$d', indice + 1 ).replace( '%2$d', n );
			stato.textContent = n ? conta + ' · ' + risultati[ indice ].testo : testi.nessuno;
			prima.hidden = dopo.hidden = n < 2;
			apri.hidden = ! n;
		}

		function aggiorna() {
			torna.remove();
			scelto = null;
			const parole = normale( campo.value ).split( /\s+/ ).filter( Boolean );
			comandi.hidden = ! parole.length;
			if ( esistente ) {
				barra.hidden = comandi.hidden;
			}
			risultati = [];
			if ( ! parole.length ) {
				stato.textContent = '';
				return;
			}
			for ( const el of controlli( modulo ) ) {
				if ( el.closest( '[hidden], [inert], [aria-hidden=true]' ) || ( ! el.getClientRects().length && ! el.closest( 'details:not([open])' ) ) ) {
					continue;
				}
				const testo = etichetta( el );
				const chiave = normale( testo );
				if ( parole.every( p => chiave.includes( p ) ) ) {
					risultati.push( { el, testo } );
				}
			}
			mostra( 0 );
		}

		function indietro() {
			scelto = null;
			torna.remove();
			campo.focus();
			campo.scrollIntoView( { block: 'center' } );
		}

		function vai() {
			const voce = risultati[ indice ];
			if ( ! voce || ! voce.el.isConnected || voce.el.disabled ) {
				aggiorna();
				return;
			}
			scelto = voce.el;
			apriGruppi( scelto );
			( scelto.closest( 'label' ) || scelto ).after( torna );
			scelto.focus( { preventScroll: true } );
			scelto.scrollIntoView( { block: 'center', inline: 'nearest' } );
		}

		function azzera() {
			campo.value = '';
			campo.dispatchEvent( new Event( 'input', { bubbles: true } ) );
			campo.focus();
		}
		campo.addEventListener( 'input', aggiorna );
		campo.addEventListener( 'keydown', e => {
			if ( ! e.isComposing && ( e.key === 'Enter' || e.key === 'Escape' ) ) {
				e.preventDefault();
				e.stopPropagation();
				if ( e.key === 'Enter' ) {
					vai();
				} else {
					azzera();
				}
			}
		} );
		document.addEventListener( 'keydown', e => {
			if ( scelto && e.key === 'Escape' && ! e.isComposing && ( e.target === scelto || e.target === torna ) ) {
				e.preventDefault();
				indietro();
			}
		} );
		window.addEventListener( 'pageshow', aggiorna );
		aggiorna();
	}

	// Il riepilogo non riceve i valori, nemmeno negli attributi. Il modulo conserva il proprio modello.
	function riepilogo( modulo, ripristina ) {
		let nota = modulo.querySelector( '[data-xb-unsaved-note]' );
		if ( ! nota ) {
			nota = crea( 'p', '', testi.nota );
			nota.setAttribute( 'data-xb-unsaved-note', '' );
			nota.setAttribute( 'role', 'status' );
			nota.hidden = true;
			modulo.prepend( nota );
		}
		const elenco = crea( 'details', 'xb-rivedi' );
		const titolo = crea( 'summary', 'xb-rivedi__titolo' );
		const lista = crea( 'ul', 'xb-rivedi__elenco' );
		elenco.setAttribute( 'data-xb-rivedi', '' );
		elenco.append( titolo, lista );
		let precedenti = [];
		function raggiungi( el ) {
			// Una ricerca per sezioni può aver nascosto un campo dopo la modifica.
			const filtro = modulo.querySelector( '[data-xb-cerca-campi]' );
			if ( filtro?.value && el.closest( '[hidden]' ) ) {
				filtro.value = '';
				filtro.dispatchEvent( new Event( 'input', { bubbles: true } ) );
			}
			apriGruppi( el );
			if ( el.isConnected && ! el.disabled && el.getClientRects().length ) {
				el.focus( { preventScroll: true } );
				el.scrollIntoView( { block: 'center', inline: 'nearest' } );
			}
		}

		function riga( el, indice ) {
			const testo = etichetta( el, true ) || testi.campo + ' ' + ( indice + 1 );
			const voce = crea( 'li', 'xb-rivedi__riga' );
			const nome = crea( 'strong', 'xb-rivedi__nome', testo );
			const azioni = crea( 'div', 'xb-campi__azioni' );
			const vai = pulsante( testi.vai, () => raggiungi( el ) );
			const annulla = pulsante( testi.annulla, () => {
				if ( el.form !== modulo || ! el.isConnected ) {
					return;
				}
				const torna = ripristina( el ) || el;
				const successiva = lista.children[ Math.min( indice, lista.children.length - 1 ) ];
				if ( ! elenco.hidden && successiva ) {
					const comando = successiva.querySelector( 'button:last-child' );
					comando.focus( { preventScroll: true } );
					// La barra fissa non deve coprire il titolo. Con molte righe ha precedenza il cursore.
					const margine = parseFloat( getComputedStyle( elenco ).scrollMarginTop ) || 0;
					const visibile = elenco.offsetHeight + margine < window.innerHeight ? elenco : comando;
					visibile.scrollIntoView( { block: 'nearest', inline: 'nearest' } );
				} else {
					raggiungi( torna );
				}
			} );
			vai.setAttribute( 'aria-label', testi.vai + ' · ' + testo );
			annulla.setAttribute( 'aria-label', testi.annulla + ' · ' + testo );
			azioni.append( vai, annulla );
			voce.append( nome, azioni );
			return voce;
		}

		return campi => {
			nota.hidden = ! campi.length;
			if ( precedenti.length === campi.length && campi.every( ( el, i ) => precedenti[ i ] === el ) ) {
				return;
			}
			// Una risposta in ritardo può cambiare le righe mentre una persona usa la tastiera.
			const attivo = document.activeElement;
			const posizione = Array.from( lista.children ).findIndex( voce => voce.contains( attivo ) );
			const scelto = precedenti[ posizione ];
			const ultimo = scelto && attivo.matches( 'button:last-child' );
			precedenti = campi;
			if ( ! elenco.isConnected && campi.length ) {
				nota.classList.add( 'screen-reader-text' );
				const fondo = nota.closest( '.xb-end' );
				if ( fondo ) {
					fondo.before( elenco );
				} else {
					nota.after( elenco );
				}
			}
			elenco.hidden = ! campi.length;
			if ( ! campi.length ) {
				elenco.open = false;
			}
			titolo.textContent = testi.rivedi + ' · ' + campi.length;
			nota.textContent = testi.nota + ' · ' + campi.length;
			lista.replaceChildren( ...campi.map( riga ) );
			if ( scelto && campi.includes( scelto ) ) {
				lista.children[ campi.indexOf( scelto ) ].querySelector( ultimo ? 'button:last-child' : 'button' ).focus( { preventScroll: true } );
			}
		};
	}

	// Lo stato di partenza rimane in questa pagina. I dati di accesso non vengono duplicati.
	function valore( el ) {
		if ( el.type === 'checkbox' || el.type === 'radio' ) {
			return el.checked;
		}
		if ( el.type === 'select-multiple' ) {
			return Array.from( el.options, opzione => opzione.selected ? '1' : '0' ).join( '' );
		}
		if ( el.type === 'password' ) {
			return el.value !== el.defaultValue;
		}
		if ( el.type === 'file' ) {
			return Boolean( el.files?.length );
		}
		return el.value;
	}

	/** Lo stato di partenza di un campo aggiunto dopo (una riga nuova): quello scritto nel suo HTML. */
	function diSerie( el ) {
		if ( el.type === 'checkbox' || el.type === 'radio' ) {
			return el.defaultChecked;
		}
		if ( el.type === 'select-multiple' ) {
			return Array.from( el.options, opzione => opzione.defaultSelected ? '1' : '0' ).join( '' );
		}
		if ( el.type === 'select-one' ) {
			const scelte = Array.from( el.options );
			return ( scelte.findLast( opzione => opzione.defaultSelected ) || scelte.find( opzione => ! opzione.disabled ) || { value: '' } ).value;
		}
		if ( el.type === 'password' || el.type === 'file' ) {
			return false;
		}
		return el.defaultValue;
	}

	function proteggi( modulo ) {
		if ( modulo.dataset.xbImpostazioni === 'async' ) {
			// Il pannello asincrono conosce l'ultima risposta accettata, anche se la bozza è già cambiata.
			const elenca = riepilogo( modulo, el => {
				el.dispatchEvent( new CustomEvent( 'xb:annulla-campo', { bubbles: true } ) );
			} );
			modulo.addEventListener( 'xb:campi-modificati', e => {
				if ( e.target === modulo && Array.isArray( e.detail ) ) {
					const ammessi = new Set( controlli( modulo ) );
					elenca( e.detail.filter( el => ammessi.has( el ) ) );
				}
			} );
			return;
		}
		// Un campo bloccato può diventare modificabile quando si sceglie un'altra opzione.
		const inizio = new Map( controlli( modulo, true ).map( el => [ el, valore( el ) ] ) );
		const elenca = riepilogo( modulo, ripristina );
		let ripristinando = false;
		function ripristina( el ) {
			if ( ! inizio.has( el ) || el.matches( ':disabled, [readonly]' ) ) {
				verifica();
				return el;
			}
			const prima = inizio.get( el );
			let obiettivo = el;
			if ( el.type === 'radio' ) {
				const gruppo = controlli( modulo, true ).filter( m => m.type === 'radio' && m.name === el.name );
				const precedente = gruppo.find( m => inizio.get( m ) );
				el.checked = false;
				if ( precedente ) {
					precedente.checked = true;
					obiettivo = precedente;
				}
			} else if ( el.type === 'checkbox' ) {
				el.checked = prima;
			} else if ( el.type === 'select-multiple' ) {
				Array.from( el.options ).forEach( ( opzione, i ) => {
					opzione.selected = prima[ i ] === '1';
				} );
			} else if ( el.type === 'password' ) {
				el.value = el.defaultValue;
			} else if ( el.type === 'file' ) {
				el.value = '';
			} else {
				el.value = prima;
			}
			// Notifica i controlli dipendenti, senza simulare un clic o un invio.
			ripristinando = true;
			try {
				obiettivo.dispatchEvent( new Event( 'input', { bubbles: true } ) );
				obiettivo.dispatchEvent( new Event( 'change', { bubbles: true } ) );
			} finally {
				ripristinando = false;
				verifica();
			}
			return obiettivo;
		}
		let invio;
		function avvisa( e ) {
			const salvando = invio && ! invio.defaultPrevented;
			invio = null;
			if ( salvando ) {
				return;
			}
			e.preventDefault();
			e.returnValue = '';
		}
		function verifica() {
			invio = null;
			const diversi = [];
			const radio = new Map();
			for ( const el of controlli( modulo ) ) {
				if ( ! inizio.has( el ) ) {
					inizio.set( el, diSerie( el ) );
				}
				if ( valore( el ) === inizio.get( el ) ) {
					continue;
				}
				if ( el.type === 'radio' ) {
					if ( radio.has( el.name ) ) {
						if ( el.checked ) {
							diversi[ radio.get( el.name ) ] = el;
						}
						continue;
					}
					radio.set( el.name, diversi.length );
				}
				diversi.push( el );
			}
			elenca( diversi );
			if ( diversi.length ) {
				window.addEventListener( 'beforeunload', avvisa );
			} else {
				window.removeEventListener( 'beforeunload', avvisa );
			}
		}
		function modifica( e ) {
			if ( ! ripristinando && e.target.form === modulo && e.target.name ) {
				verifica();
			}
		}
		document.addEventListener( 'input', modifica );
		document.addEventListener( 'change', modifica );
		modulo.addEventListener( 'reset', () => setTimeout( verifica, 0 ) );
		window.addEventListener( 'pageshow', verifica );
		modulo.addEventListener( 'submit', e => {
			const destinazione = e.submitter?.getAttribute( 'formtarget' ) || modulo.getAttribute( 'target' );
			// beforeunload vedrà anche una cancellazione decisa più tardi da un altro gestore.
			invio = ! destinazione || destinazione === '_self' ? e : null;
		} );
	}

	for ( const punto of document.querySelectorAll( '[data-xb-impostazioni]' ) ) {
		const modulo = punto.closest( 'form' );
		if ( ! modulo || modulo.hasAttribute( 'data-xb-campi-pronti' ) ) {
			continue;
		}
		modulo.setAttribute( 'data-xb-campi-pronti', '' );
		cerca( modulo );
		proteggi( modulo );
	}
	window.addEventListener( 'hashchange', destinazione );
	window.addEventListener( 'xb:focus-field', destinazione );
	if ( document.readyState === 'complete' ) {
		destinazione();
	} else {
		window.addEventListener( 'load', destinazione, { once: true } );
	}
}() );
