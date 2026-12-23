import { setIcon, setTooltip } from 'obsidian';
import { datePart, suggestedDateTime, timePart } from '../dates';
import { t } from '../i18n';
import type { ListColor } from '../model';

export function iconButton(
	parent: HTMLElement,
	icon: string,
	label: string,
	onClick: (event: MouseEvent) => void,
	cls = '',
): HTMLButtonElement {
	const button = parent.createEl('button', {
		cls: `clickable-icon quests-icon-button ${cls}`.trim(),
		attr: { 'aria-label': label, type: 'button' },
	});
	setIcon(button, icon);
	setTooltip(button, label);
	button.addEventListener('click', (event) => {
		event.stopPropagation();
		onClick(event);
	});
	return button;
}

/** Button with an icon and a text label, the size of an icon button in height. */
export function textButton(
	parent: HTMLElement,
	icon: string,
	label: string,
	onClick: (event: MouseEvent) => void,
	cls = '',
): HTMLButtonElement {
	const button = parent.createEl('button', { cls: `mod-cta quests-text-button ${cls}`.trim(), attr: { type: 'button' } });
	setIcon(button.createSpan({ cls: 'quests-text-button-icon' }), icon);
	button.createSpan({ cls: 'quests-text-button-label', text: label });
	setTooltip(button, label);
	button.addEventListener('click', (event) => {
		event.stopPropagation();
		onClick(event);
	});
	return button;
}

/**
 * Round "done" checkbox. A plain element rather than a <button>: theme and mobile button styles
 * (padding, min-height) would stretch it into an oval.
 */
export function renderCheckbox(parent: HTMLElement, checked: boolean, color: ListColor | null, onToggle: () => void): HTMLElement {
	const label = checked ? t('markOpen') : t('markDone');
	const box = parent.createDiv({
		cls: 'quests-check quests-no-drag',
		attr: { role: 'checkbox', tabindex: '0', 'aria-checked': String(checked), 'aria-label': label },
	});
	box.toggleClass('is-checked', checked);
	setColor(box, color);
	setIcon(box, 'check');
	setTooltip(box, label);
	const toggle = (event: Event) => {
		event.preventDefault();
		event.stopPropagation();
		onToggle();
	};
	box.addEventListener('click', toggle);
	box.addEventListener('keydown', (event) => {
		if (event.key === ' ' || event.key === 'Enter') {
			toggle(event);
		}
	});
	return box;
}

/** Opens the browser's date/time picker; falls back to focusing the input (which opens it on phones). */
export function openNativePicker(input: HTMLInputElement): void {
	try {
		if (typeof input.showPicker === 'function') {
			input.showPicker();
			return;
		}
	} catch {
		// Not allowed here (e.g. not a user gesture); focus instead.
	}
	input.focus();
}

/** Seed an empty picker before it opens. Tab alone leaves the task all-day. */
export function suggestTime(date: HTMLInputElement, time: HTMLInputElement, getStart: () => string | null): void {
	let suggestedDay: string | null = null;
	const suggest = () => {
		if (time.value) return;
		const start = getStart();
		if (!date.value && !start) return;
		const suggestion = suggestedDateTime(date.value, start);
		suggestedDay = datePart(suggestion);
		time.value = timePart(suggestion) ?? '';
	};
	const activate = () => {
		suggest();
		// Accepting a prefilled value in a native picker may not fire a change event.
		if (suggestedDay) time.dispatchEvent(new Event('change'));
	};

	// In Chromium changing the segment under the mouse during focus swallows the click.
	let mouseDown = false;
	time.addEventListener('mousedown', () => { mouseDown = true; });
	time.addEventListener('mouseup', () => { mouseDown = false; });
	time.addEventListener('focus', () => {
		if (!mouseDown) suggest();
	});
	time.addEventListener('pointerup', (event) => {
		// A completed tap precedes the synthetic mouse events and the native iOS picker.
		if (event.pointerType === 'touch') activate();
	});
	time.addEventListener('click', activate);
	time.addEventListener('keydown', (event) => {
		if (event.key === 'Enter' || event.key === ' ' || (event.altKey && event.key === 'ArrowDown')) activate();
	});
	time.addEventListener('change', () => {
		if (suggestedDay && time.value) date.value = suggestedDay;
		suggestedDay = null;
	});
	time.addEventListener('blur', () => {
		mouseDown = false;
		if (suggestedDay) time.value = '';
		suggestedDay = null;
	});
}

/** Theme color for a list or calendar; neutral accent when none is set. */
export function colorValue(color: ListColor | null): string {
	return color ? `var(--color-${color})` : 'var(--text-faint)';
}

export function setColor(el: HTMLElement, color: ListColor | null): void {
	el.setCssProps({ '--quests-color': colorValue(color) });
}

/** Makes a div behave like a button for keyboard users. */
export function makeActivatable(el: HTMLElement, activate: () => void): void {
	el.setAttrs({ role: 'button', tabindex: '0' });
	el.addEventListener('click', activate);
	el.addEventListener('keydown', (event) => {
		if ((event.key === 'Enter' || event.key === ' ') && event.target === el) {
			event.preventDefault();
			activate();
		}
	});
}

/** Re-measure wrapped lines after text or column width changes. */
export function fitTextarea(textarea: HTMLTextAreaElement): void {
	textarea.setCssProps({ height: 'auto' });
	textarea.setCssProps({ height: `${textarea.scrollHeight + textarea.offsetHeight - textarea.clientHeight}px` });
}

export function autoGrow(textarea: HTMLTextAreaElement): void {
	const fit = () => fitTextarea(textarea);
	textarea.addEventListener('input', fit);
	window.setTimeout(fit, 0);
}
