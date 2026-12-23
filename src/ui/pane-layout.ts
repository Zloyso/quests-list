import { t } from '../i18n';
import type { PaneWidths } from '../settings';

const MIN_WIDTHS: PaneWidths = [190, 240, 280];
const DEFAULT_TRACKS = ['270px', '360px', '1fr'];

/** CSS Grid scales the measured widths as fractions, including when a tab is resized. */
export function addPaneDividers(
	container: HTMLElement,
	panes: [HTMLElement, HTMLElement, HTMLElement],
	saved: PaneWidths | null,
	save: (widths: PaneWidths | null) => void,
): () => void {
	const measure = (): PaneWidths => panes.map((pane) => pane.getBoundingClientRect().width) as PaneWidths;
	const dividers = [t('resizeLists'), t('resizeTasks')].map((label, index) => {
		const divider = container.createDiv({
			cls: 'quests-divider',
			attr: { role: 'separator', tabindex: '0', 'aria-orientation': 'vertical', 'aria-label': label, title: t('resetWidths') },
		});
		panes[index].after(divider);
		return divider;
	});

	const updateValues = (widths = measure()) => {
		dividers.forEach((divider, i) => {
			const total = widths[i] + widths[i + 1];
			if (total > 0) {
				const percent = (pixels: number) => String(Math.round(100 * pixels / total));
				divider.setAttrs({
					'aria-valuemin': percent(MIN_WIDTHS[i]),
					'aria-valuenow': percent(widths[i]),
					'aria-valuemax': percent(total - MIN_WIDTHS[i + 1]),
				});
			}
		});
	};
	const apply = (widths: PaneWidths | null) => {
		const tracks = MIN_WIDTHS.map((min, i) => `minmax(${min}px, ${widths ? `${widths[i]}fr` : DEFAULT_TRACKS[i]})`);
		container.setCssProps({ '--quests-columns': tracks.join(' 0px ') });
		updateValues(widths ?? measure());
	};
	const commit = (widths: PaneWidths | null) => {
		saved = widths;
		apply(widths);
		save(widths);
	};
	apply(saved);

	dividers.forEach((divider, i) => {
		const resize = (widths: PaneWidths, delta: number): PaneWidths => {
			const next: PaneWidths = [...widths];
			const move = Math.max(MIN_WIDTHS[i] - widths[i], Math.min(delta, widths[i + 1] - MIN_WIDTHS[i + 1]));
			next[i] += move;
			next[i + 1] -= move;
			return next;
		};
		let drag: { id: number; x: number; widths: PaneWidths } | null = null;
		divider.addEventListener('pointerdown', (event) => {
			if (event.button !== 0 || drag) return;
			event.preventDefault();
			divider.setPointerCapture(event.pointerId);
			drag = { id: event.pointerId, x: event.clientX, widths: measure() };
			divider.addClass('is-resizing');
		});
		divider.addEventListener('pointermove', (event) => {
			if (drag?.id === event.pointerId) apply(resize(drag.widths, event.clientX - drag.x));
		});
		divider.addEventListener('pointerup', (event) => {
			if (drag?.id !== event.pointerId) return;
			const delta = event.clientX - drag.x;
			if (delta) commit(resize(drag.widths, delta));
			else apply(saved);
			drag = null;
			divider.removeClass('is-resizing');
		});
		const cancel = (event: PointerEvent) => {
			if (drag?.id !== event.pointerId) return;
			drag = null;
			divider.removeClass('is-resizing');
			apply(saved);
		};
		divider.addEventListener('pointercancel', cancel);
		divider.addEventListener('lostpointercapture', cancel);
		divider.addEventListener('dblclick', () => commit(null));
		divider.addEventListener('keydown', (event) => {
			if (event.key === 'Enter') {
				commit(null);
			} else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
				commit(resize(measure(), event.key === 'ArrowLeft' ? -10 : 10));
			} else {
				return;
			}
			event.preventDefault();
			event.stopPropagation();
		});
	});
	return updateValues;
}
