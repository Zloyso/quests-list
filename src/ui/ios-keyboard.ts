/**
 * Keep the active Quests surface inside the part of the iPhone screen above the keyboard.
 * The web view, Obsidian's layout and the visual viewport can resize independently.
 */
export function watchIosKeyboard(doc: Document): () => void {
	const win = doc.defaultView!;
	const viewport = win.visualViewport;
	let root: HTMLElement | null = null;
	let frame = 0;
	let fullHeight = win.innerHeight;
	let width = win.innerWidth;

	const schedule = () => {
		if (!frame) frame = win.requestAnimationFrame(update);
	};
	const resize = new ResizeObserver(schedule);
	// Some versions of Obsidian report a keyboard inset without resizing the viewport.
	const insets = new MutationObserver(schedule);
	const reset = () => {
		resize.disconnect();
		insets.disconnect();
		root?.removeEventListener('input', schedule);
		root?.removeClass('quests-ios-input');
		root?.setCssProps({ '--quests-visible-height': '', '--quests-visible-top': '', '--quests-modal-shift': '' });
		root = null;
	};

	function update() {
		frame = 0;
		const active = doc.activeElement;
		const field = active?.matches('input, textarea, select') ? active : null;
		const surface = field?.closest<HTMLElement>('.quests-view, .quests-input-modal, .quests-settings') ?? null;
		if (root !== surface) {
			reset();
			root = surface;
			if (root) {
				root.addClass('quests-ios-input');
				root.addEventListener('input', schedule);
				resize.observe(root);
				for (const el of [doc.documentElement, doc.body]) {
					insets.observe(el, { attributes: true, attributeFilter: ['style'] });
				}
			}
		}
		if (width !== win.innerWidth) {
			width = win.innerWidth;
			fullHeight = win.innerHeight;
		}
		// During a focus transfer the keyboard can remain open even with no focused field.
		fullHeight = Math.max(fullHeight, win.innerHeight);
		if (!root || !field) return;

		const top = viewport?.offsetTop ?? 0;
		let bottom = top + (viewport?.height || win.innerHeight);
		if (bottom >= fullHeight && top === 0) {
			const keyboard = parseFloat(win.getComputedStyle(root).getPropertyValue('--keyboard-height'));
			if (keyboard > 0 && keyboard < fullHeight) bottom = fullHeight - keyboard;
		}
		const view = root.hasClass('quests-view');
		const bounds = root.getBoundingClientRect();
		const start = view ? Math.max(top, bounds.top) : top;
		const end = view ? Math.min(bottom, bounds.bottom) : bottom;
		if (end <= start) return;
		root.setCssProps({
			'--quests-visible-top': `${view ? start - bounds.top : top}px`,
			'--quests-visible-height': `${end - start}px`,
		});
		if (root.hasClass('quests-input-modal')) {
			// A modal can be centered in the full window even when the keyboard overlays it.
			const modal = root.getBoundingClientRect();
			const shift = parseFloat(root.style.getPropertyValue('--quests-modal-shift')) || 0;
			const target = Math.max(start - modal.top + shift, Math.min(0, end - modal.bottom + shift));
			if (target !== shift) root.setCssProps({ '--quests-modal-shift': `${target}px` });
		}

		// Scroll only the inner pane. Scrolling the document can pan the entire app off screen.
		const scroller = field.closest<HTMLElement>('.quests-pane, .modal-content, .quests-settings');
		if (!scroller) return;
		const area = scroller.getBoundingClientRect();
		const rect = field.getBoundingClientRect();
		const first = Math.max(area.top, start) + 8;
		const last = Math.min(area.bottom, end) - 8;
		if (rect.top < first) scroller.scrollTop += rect.top - first;
		else if (rect.bottom > last) scroller.scrollTop += Math.min(rect.top - first, rect.bottom - last);
	}

	doc.addEventListener('focusin', schedule);
	doc.addEventListener('focusout', schedule);
	win.addEventListener('resize', schedule);
	viewport?.addEventListener('resize', schedule);
	viewport?.addEventListener('scroll', schedule);
	return () => {
		doc.removeEventListener('focusin', schedule);
		doc.removeEventListener('focusout', schedule);
		win.removeEventListener('resize', schedule);
		viewport?.removeEventListener('resize', schedule);
		viewport?.removeEventListener('scroll', schedule);
		win.cancelAnimationFrame(frame);
		reset();
	};
}
