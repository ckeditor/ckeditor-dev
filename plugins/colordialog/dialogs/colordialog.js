/**
 * @license Copyright (c) 2003-2023, CKSource Holding sp. z o.o. All rights reserved.
 * For licensing, see LICENSE.md or https://ckeditor.com/legal/ckeditor-oss-license
 */

CKEDITOR.dialog.add( 'colordialog', function( editor ) {
	// Define some shorthands.
	var $el = CKEDITOR.dom.element,
		$doc = CKEDITOR.document,
		lang = editor.lang.colordialog,
		colorCellCls = 'cke_colordialog_colorcell',
		focusedColorLightCls = 'cke_colordialog_focused_light',
		focusedColorDarkCls = 'cke_colordialog_focused_dark',
		selectedColorCls = 'cke_colordialog_selected';

	// Reference the dialog.
	var dialog,
		selected,
		cellsByColor = {};

	var numbering = function( id ) {
			return CKEDITOR.tools.getNextId() + '_' + id;
		},
		hicolorId = numbering( 'hicolor' ),
		hicolorTextId = numbering( 'hicolortext' ),
		selHiColorId = numbering( 'selhicolor' ),
		table;

	function clearSelected() {
		dialog.setValueOf( 'picker', 'selectedColor', '' );
	}

	function updateSelected( evt ) {
		var cell = evt.data.getTarget();
		if ( cell.is( 'td' ) )
			dialog.setValueOf( 'picker', 'selectedColor', cell.getAttribute( 'data-color' ) );
	}

	function updateSelectedPreview() {
		var value = this.getValue(),
			swatch = $doc.getById( selHiColorId );

		// The dialog also accepts hex codes without a hash, named colors and CSS color functions.
		if ( /^(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test( value ) )
			value = '#' + value;

		swatch.removeStyle( 'background-color' );
		if ( value && CKEDITOR.tools._isValidColorFormat( value ) )
			swatch.setStyle( 'background-color', value );

		if ( selected ) {
			selected.removeClass( selectedColorCls );
			selected.removeAttribute( 'aria-selected' );
		}
		var color = swatch.getStyle( 'background-color' ) && swatch.getComputedStyle( 'background-color' );
		selected = color && cellsByColor[ CKEDITOR.tools.convertRgbToHex( color ).toLowerCase() ];
		if ( selected ) {
			selected.addClass( selectedColorCls );
			selected.setAttribute( 'aria-selected', true );
		}
	}

	// Basing black-white decision off of luma scheme using the Rec. 709 version.
	function isLightColor( color ) {
		color = color.replace( /^#/, '' );
		for ( var i = 0, rgb = []; i <= 2; i++ )
			rgb[ i ] = parseInt( color.substr( i * 2, 2 ), 16 );
		var luma = ( 0.2126 * rgb[ 0 ] ) + ( 0.7152 * rgb[ 1 ] ) + ( 0.0722 * rgb[ 2 ] );
		return luma >= 165;
	}

	var focused;

	function updateHighlight( event ) {
		var cell = event.data.getTarget();
		if ( !cell.is( 'td' ) )
			return;
		var color = cell.getAttribute( 'data-color' );
		if ( event.name == 'focus' ) {
			focused = cell;
			cell.addClass( isLightColor( color ) ? focusedColorLightCls : focusedColorDarkCls );
		}
		setHighlight( color );
	}

	function removeHighlight( event ) {
		var cell = event.data.getTarget();
		if ( event.name == 'blur' ) {
			cell.removeClass( focusedColorLightCls );
			cell.removeClass( focusedColorDarkCls );
		} else if ( focused ) {
			setHighlight( focused.getAttribute( 'data-color' ) );
		}
	}

	function setHighlight( color ) {
		if ( color ) {
			$doc.getById( hicolorId ).setStyle( 'background-color', color );
			$doc.getById( hicolorTextId ).setText( color );

		} else {
			$doc.getById( hicolorId ).removeStyle( 'background-color' );
			$doc.getById( hicolorTextId ).setText( '—' );
		}
	}

	function onKeyStrokes( evt ) {
		var domEvt = evt.data,
			element = domEvt.getTarget(),
			keystroke = domEvt.getKeystroke(),
			rtl = editor.lang.dir == 'rtl',
			relative,
			nodeToMove;

		switch ( keystroke ) {
			// The grayscale row has one more swatch than the hue rows.
			case 38:
			case 40:
				relative = keystroke == 38 ? element.getParent().getPrevious() : element.getParent().getNext();
				if ( relative )
					relative.getChild( Math.min( element.getIndex(), relative.getChildCount() - 1 ) ).focus();
				domEvt.preventDefault();
				break;

			// SPACE
			// ENTER
			case 32:
			case 13:
				updateSelected( evt );
				domEvt.preventDefault();
				break;

			// RIGHT-ARROW
			case rtl ? 37 : 39:
				// relative is TD
				if ( ( nodeToMove = element.getNext() ) ) {
					if ( nodeToMove.type == 1 ) {
						nodeToMove.focus();
						domEvt.preventDefault( true );
					}
				}
				// relative is TR
				else if ( ( relative = element.getParent().getNext() ) ) {
					nodeToMove = relative.getChild( [ 0 ] );
					if ( nodeToMove && nodeToMove.type == 1 ) {
						nodeToMove.focus();
						domEvt.preventDefault( true );
					}
				}
				break;

			// LEFT-ARROW
			case rtl ? 39 : 37:
				// relative is TD
				if ( ( nodeToMove = element.getPrevious() ) ) {
					nodeToMove.focus();
					domEvt.preventDefault( true );
				}
				// relative is TR
				else if ( ( relative = element.getParent().getPrevious() ) ) {
					nodeToMove = relative.getLast();
					nodeToMove.focus();
					domEvt.preventDefault( true );
				}
				break;
			default:
				// Do not stop not handled events.
				return;
		}
	}

	function createColorTable() {
		table = CKEDITOR.dom.element.createFromHtml( '<table tabIndex="-1" class="cke_colordialog_table"' +
			' aria-label="' + lang.options + '" role="grid">' +
			'<caption class="cke_voice_label">' + lang.options + '</caption>' +
			'<tbody role="presentation"></tbody></table>' );

		table.on( 'mouseover', updateHighlight );
		table.on( 'mouseout', removeHighlight );

		// The original web-safe palette, grouped into hue columns from light to dark.
		// The last row contains all sixteen grays, including the neutrals from the color cube.
		var rows = [
			'ffcccc ff9966 ffffcc ccff66 ccff99 ccffcc 99ffcc ccffff 66ccff 99ccff ccccff cc99ff ffccff ff66cc ff99cc',
			'ff9999 ff9933 ffff99 ccff33 99ff66 99ff99 66ff99 99ffff 66cccc 6699ff 9999ff 9966ff ff99ff ff33ff ff6699',
			'cc9999 cc9966 ffcc99 cccc66 99ff33 66ff66 33ff99 66ffff 33ccff 6699cc 9999cc 9966cc cc99cc ff33cc cc6699',
			'ff6666 ff6633 ffff66 ffff00 66ff33 99cc99 33ff66 66ffcc 00ffff 3399ff 6666ff 9933ff ff66ff 996699 ff3399',
			'cc6666 ff6600 ffcc66 ccff00 99cc66 33ff33 66cc99 99cccc 33cccc 3366ff 6666cc 6633ff cc66ff cc33cc ff3366',
			'ff3333 cc6633 cccc99 cccc33 99ff00 66cc66 00ff66 33ffff 00ccff 3399cc 3333ff 6633cc cc66cc ff00ff cc3399',
			'996666 ff3300 ffff33 999966 66ff00 33ff00 00ff33 33ffcc 669999 0099ff 666699 6600ff cc33ff ff00cc cc3366',
			'cc3333 cc6600 ffcc33 cccc00 99cc33 00ff00 33cc66 00ffcc 00cccc 3366cc 3333cc 3300ff 9933cc 993399 ff0099',
			'ff0033 996633 ffcc00 99cc00 66cc33 33cc33 00cc66 00ff99 339999 0066ff 0033ff 663399 cc00ff cc00cc ff0066',
			'ff0000 cc3300 ff9900 999933 66cc00 669966 00cc33 33cc99 0099cc 336699 0000ff 3300cc 9900ff cc0099 993366',
			'993333 993300 cc9933 999900 669933 33cc00 009933 00cc99 009999 0066cc 333399 330099 9900cc 663366 cc0066',
			'cc0033 990000 cc9900 666633 669900 00cc00 336633 339966 336666 006699 0033cc 000099 6600cc 990099 990066',
			'cc0000 660000 996600 666600 339900 339933 006600 009966 006666 003399 0000cc 000066 660099 660066 990033',
			'663333 330000 663300 333300 336600 009900 003300 006633 003333 003366 333366 000033 330066 330033 660033',
			'ffffff eeeeee dddddd cccccc bbbbbb aaaaaa 999999 888888 777777 666666 555555 444444 333333 222222 111111 000000'
		];

		CKEDITOR.tools.array.forEach( rows, function( colors ) {
			var row = table.$.insertRow( -1 );
			row.setAttribute( 'role', 'row' );
			CKEDITOR.tools.array.forEach( colors.split( ' ' ), function( color ) {
				appendColorCell( row, '#' + color );
			} );
		} );

		// This function creates a single color cell in the color table.
		function appendColorCell( targetRow, color ) {
			var cell = new $el( targetRow.insertCell( -1 ) );
			cell.setAttribute( 'class', 'ColorCell ' + colorCellCls );
			cell.setAttribute( 'tabIndex', -1 );
			cell.setAttribute( 'role', 'gridcell' );

			cell.on( 'keydown', onKeyStrokes );
			cell.on( 'click', updateSelected );
			cell.on( 'focus', updateHighlight );
			cell.on( 'blur', removeHighlight );

			cell.setStyle( 'background-color', color );
			cell.setAttribute( 'data-color', color );
			cellsByColor[ color ] = cell;

			var colorLabel = numbering( 'color_table_cell' );
			cell.setAttribute( 'aria-labelledby', colorLabel );
			cell.append( CKEDITOR.dom.element.createFromHtml( '<span id="' + colorLabel + '" class="cke_voice_label">' + color + '</span>', CKEDITOR.document ) );
		}

	}

	createColorTable();

	// Load CSS.
	CKEDITOR.document.appendStyleSheet( CKEDITOR.getUrl( CKEDITOR.plugins.get( 'colordialog' ).path + 'dialogs/colordialog.css' ) );

	return {
		title: lang.title,
		minWidth: 280,
		width: Math.min( 414, $doc.getWindow().getViewPaneSize().width - 16 ),
		minHeight: 0,
		onShow: function( evt ) {
			var color = evt.data.selectionColor;
			if ( color && color != evt.data.automaticTextColor && !( color == '#rgba(0, 0, 0, 0)' && evt.data.type == 'back' ) )
				dialog.setValueOf( 'picker', 'selectedColor', color );
			focused = selected || null;
		},
		onLoad: function() {
			dialog = this;
			dialog.getElement().addClass( 'cke_colordialog_dialog' );
			dialog.getElement().addClass( 'wj-dialog-no-maximize' );
		},
		onHide: function() {
			clearSelected();
			focused = null;
			setHighlight( false );
		},
		contents: [ {
			id: 'picker',
			label: lang.title,
			accessKey: 'I',
			elements: [ {
				type: 'html',
				html: '<div class="cke_colordialog_palette"><span class="cke_colordialog_label">' +
					CKEDITOR.tools.htmlEncode( lang.options ) + '</span><div class="cke_colordialog_scroll"></div></div>',
				onLoad: function() {
					this.getElement().findOne( '.cke_colordialog_scroll' ).append( table );
				},
				focus: function() {
					( focused || table.findOne( 'td' ) ).focus();
				}
			}, {
				type: 'hbox',
				className: 'cke_colordialog_values',
				widths: [ 'auto', 'auto', 'auto' ],
				padding: 0,
				children: [ {
					type: 'html',
					html: '<div class="cke_colordialog_preview"><span class="cke_colordialog_label">' +
						CKEDITOR.tools.htmlEncode( editor.lang.common.preview ) + '</span><div class="cke_colordialog_readout">' +
						'<span aria-hidden="true" class="cke_colordialog_chip" id="' + hicolorId + '"></span>' +
						'<span id="' + hicolorTextId + '">—</span></div></div>'
				}, {
					type: 'text',
					id: 'selectedColor',
					className: 'cke_colordialog_field',
					label: lang.selected,
					onLoad: function() {
						var input = this.getInputElement(),
							swatch = input.getParent().append( 'span' );
						swatch.setAttributes( { id: selHiColorId, 'class': 'cke_colordialog_chip', 'aria-hidden': 'true' } );
						input.setAttribute( 'placeholder', '#RRGGBB' );
						input.on( 'input', updateSelectedPreview, this );
					},
					onChange: updateSelectedPreview
				}, {
					type: 'button',
					id: 'clear',
					label: lang.clear,
					onClick: clearSelected
				} ]
			} ]
		} ]
	};
} );
